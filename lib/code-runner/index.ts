/**
 * Runs learner JavaScript from `code` blocks (SPEC section 11.2). Client-only.
 *
 * Isolation, outermost first:
 *  1. A fresh, invisible <iframe sandbox="allow-scripts"> per run, WITHOUT allow-same-origin: the frame gets an opaque
 *     origin, so it can't touch the app's DOM, cookies, localStorage or make same-origin requests. Its srcdoc is the
 *     static RUNNER_HTML below (content is never interpolated into it) with a CSP that blocks all network access.
 *  2. Inside the frame, the code runs in a dedicated Web Worker (no DOM at all), loaded from a blob: URL. An infinite
 *     loop only blocks the worker, which the frame terminates after the timeout.
 *  3. The parent only talks to the frame via postMessage and only accepts messages whose `source` is that frame.
 *  4. The parent has its own backstop timer and removes the frame regardless.
 *
 * Nothing here (or in the frame) uses eval or new Function; the code is loaded as a script inside the sandbox.
 */

export const DEFAULT_TIMEOUT_MS = 2000
/** Extra time the parent allows for the frame to boot before giving up. */
const BOOT_GRACE_MS = 3000
const MAX_LINES = 500
const MAX_LINE_CHARS = 10_000

export interface RunResult {
  /** console output, one entry per console.* call. */
  lines: string[]
  /** Uncaught error, e.g. "ReferenceError: x is not defined". */
  error?: string
  timedOut: boolean
}

/**
 * Worker bootstrap: replaces console.*, then loads the learner's script (a blob: URL sent by the frame) with
 * importScripts so syntax and runtime errors are caught and reported. Posts {t:'log'} per call and {t:'done'}.
 */
const WORKER_PRELUDE = String.raw`
"use strict";
(function () {
  var post = self.postMessage.bind(self);
  function fmt(v, d) {
    if (typeof v === "string") return d ? JSON.stringify(v) : v;
    if (v === null) return "null";
    if (v === undefined) return "undefined";
    if (typeof v === "function") return "[Function" + (v.name ? ": " + v.name : " (anonymous)") + "]";
    if (typeof v === "bigint") return v + "n";
    if (typeof v === "symbol") return v.toString();
    if (typeof v === "number") return Object.is(v, -0) ? "-0" : String(v);
    if (typeof v !== "object") return String(v);
    if (v instanceof Error) return v.name + ": " + v.message;
    if (d > 3) return Array.isArray(v) ? "[Array]" : "[Object]";
    try {
      if (Array.isArray(v)) return "[" + v.map(function (x) { return fmt(x, d + 1); }).join(", ") + "]";
      if (v instanceof Map) return "Map(" + v.size + ") {" + Array.from(v).map(function (e) { return " " + fmt(e[0], d + 1) + " => " + fmt(e[1], d + 1); }).join(",") + (v.size ? " " : "") + "}";
      if (v instanceof Set) return "Set(" + v.size + ") {" + Array.from(v).map(function (e) { return " " + fmt(e, d + 1); }).join(",") + (v.size ? " " : "") + "}";
      var keys = Object.keys(v);
      if (!keys.length) return "{}";
      return "{ " + keys.map(function (k) { return k + ": " + fmt(v[k], d + 1); }).join(", ") + " }";
    } catch (e) { return String(v); }
  }
  function out() { post({ t: "log", s: Array.prototype.map.call(arguments, function (a) { return fmt(a, 0); }).join(" ") }); }
  ["log", "info", "warn", "error", "debug"].forEach(function (k) { console[k] = out; });
  self.onerror = function (msg) { post({ t: "err", s: String(msg) }); return true; };
  self.onunhandledrejection = function (e) { post({ t: "err", s: "Uncaught (in promise) " + fmt(e.reason, 0) }); };
  self.onmessage = function (e) {
    self.onmessage = null;
    var err;
    try { importScripts(e.data); }
    catch (x) { err = x && x.name ? x.name + ": " + x.message : String(x); }
    // Let promise callbacks and zero-delay timers flush before reporting.
    setTimeout(function () { post({ t: "done", error: err }); }, 50);
  };
})();
`

/** The frame's own script: boots a worker per run request, relays output, enforces the timeout. */
const FRAME_SCRIPT = String.raw`
(function () {
  var PRELUDE = ${JSON.stringify(WORKER_PRELUDE)};
  var MAX_LINES = ${MAX_LINES}, MAX_CHARS = ${MAX_LINE_CHARS};
  function send(m) { parent.postMessage(m, "*"); }
  window.addEventListener("message", function (e) {
    if (e.source !== parent) return;
    var d = e.data;
    if (!d || d.type !== "lf-run" || typeof d.code !== "string") return;
    var id = d.id, lines = [], error, done = false, worker, timer;
    function finish(timedOut) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { worker && worker.terminate(); } catch (_) {}
      send({ type: "lf-result", id: id, lines: lines, error: error, timedOut: timedOut });
    }
    try {
      var code = URL.createObjectURL(new Blob([d.code], { type: "text/javascript" }));
      worker = new Worker(URL.createObjectURL(new Blob([PRELUDE], { type: "text/javascript" })));
    } catch (x) {
      error = "The sandbox could not start (" + (x && x.message ? x.message : x) + ")";
      finish(false);
      return;
    }
    timer = setTimeout(function () { finish(true); }, Math.min(Math.max(+d.timeoutMs || 2000, 100), 10000));
    worker.onmessage = function (ev) {
      var m = ev.data || {};
      if (m.t === "log") { if (lines.length < MAX_LINES) lines.push(String(m.s).slice(0, MAX_CHARS)); }
      else if (m.t === "err") { if (!error) error = String(m.s); }
      else if (m.t === "done") { if (m.error && !error) error = String(m.error); finish(false); }
    };
    worker.onerror = function (ev) { ev.preventDefault(); if (!error) error = ev.message || "Error"; finish(false); };
    worker.postMessage(code);
  });
  send({ type: "lf-ready" });
})();
`

/** Static document for the sandbox frame. Content never gets interpolated into it. */
export const RUNNER_HTML = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:"></head><body><script>${FRAME_SCRIPT}</script></body></html>`

export const SANDBOX = 'allow-scripts'

let seq = 0

/** Strips engine plumbing from error messages ("Failed to execute 'importScripts' ...: Unexpected token"). */
export function cleanError(message: string): string {
  return message.replace(/Failed to execute 'importScripts' on 'WorkerGlobalScope':\s*/, '').replace(/^Uncaught\s+(?=\w*Error)/, '')
}

/**
 * Runs `code` in a fresh sandboxed frame and resolves with its console output. Never rejects; failures to boot are
 * reported as `error`, a hung frame as `timedOut`.
 */
export function runInSandbox(code: string, { timeoutMs = DEFAULT_TIMEOUT_MS }: { timeoutMs?: number } = {}): Promise<RunResult> {
  return new Promise((resolve) => {
    const id = `run-${++seq}`
    const iframe = document.createElement('iframe')
    iframe.setAttribute('sandbox', SANDBOX)
    iframe.setAttribute('aria-hidden', 'true')
    iframe.setAttribute('tabindex', '-1')
    iframe.title = 'Code sandbox'
    iframe.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden'
    iframe.srcdoc = RUNNER_HTML

    let settled = false
    const finish = (r: RunResult) => {
      if (settled) return
      settled = true
      window.removeEventListener('message', onMessage)
      clearTimeout(backstop)
      iframe.remove()
      resolve(r)
    }

    const onMessage = (e: MessageEvent) => {
      // Only our frame. Its origin is opaque ("null"), so the source window is the identity check.
      if (!iframe.contentWindow || e.source !== iframe.contentWindow) return
      const d = e.data as { type?: string; id?: string; lines?: unknown; error?: unknown; timedOut?: unknown }
      if (d?.type === 'lf-ready') {
        iframe.contentWindow.postMessage({ type: 'lf-run', id, code, timeoutMs }, '*')
      } else if (d?.type === 'lf-result' && d.id === id) {
        finish({
          lines: Array.isArray(d.lines) ? d.lines.slice(0, MAX_LINES).map((l) => String(l).slice(0, MAX_LINE_CHARS)) : [],
          error: typeof d.error === 'string' && d.error ? cleanError(d.error) : undefined,
          timedOut: d.timedOut === true,
        })
      }
    }

    const backstop = setTimeout(() => finish({ lines: [], timedOut: true }), timeoutMs + BOOT_GRACE_MS)
    window.addEventListener('message', onMessage)
    document.body.appendChild(iframe)
  })
}
