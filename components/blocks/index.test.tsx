// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Block, Lesson } from '@/lib/content/schema'
import { BLOCK_TYPES } from '@/lib/design/blocks'

vi.mock('mermaid', () => ({
  default: { initialize: vi.fn(), render: vi.fn(() => new Promise(() => {})) },
}))

import { LessonBlock } from './index'

afterEach(cleanup)

function allLessons(): { where: string; lesson: Lesson }[] {
  const root = join(process.cwd(), 'content/topics')
  return readdirSync(root).flatMap((topic) =>
    readdirSync(join(root, topic, 'lessons')).map((f) => ({
      where: `${topic}/${f}`,
      lesson: JSON.parse(readFileSync(join(root, topic, 'lessons', f), 'utf8')) as Lesson,
    })),
  )
}

describe('LessonBlock', () => {
  it('renders every block and check question of every lesson on main', () => {
    const seen = new Set<string>()
    for (const { where, lesson } of allLessons()) {
      for (const block of [...lesson.blocks, ...lesson.check]) {
        const { container } = render(<LessonBlock block={block} />)
        const shell = container.querySelector('[data-slot="block-shell"]')
        expect(shell?.getAttribute('data-block-type'), where).toBe(block.type)
        seen.add(block.type)
        cleanup()
      }
    }
    // Every type is exercised by real content (code / diagram come from non-golden topics).
    expect([...seen].sort()).toEqual([...BLOCK_TYPES].sort())
  })

  it('renders a calm placeholder for unknown block types', () => {
    render(<LessonBlock block={{ type: 'hologram' } as unknown as Block} />)
    expect(screen.getByText(/needs a newer version of the app/)).toBeTruthy()
  })
})
