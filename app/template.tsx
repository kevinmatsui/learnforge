/**
 * Page transitions: a template re-mounts on every navigation, so each page fades up into place (220ms ease-out,
 * off under prefers-reduced-motion). `backwards` fill leaves no transform behind, so fixed/sticky descendants
 * keep working once the animation ends.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <div data-slot="page" className="animate-page-in">
      {children}
    </div>
  )
}
