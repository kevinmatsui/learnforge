import { categoryVars, getCategoryStyle } from '@/lib/design/categories'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

/** Category label in the category's own hue, with its icon. */
export function CategoryChip({
  id,
  name,
  size = 'default',
  className,
}: {
  id: string
  name: string
  size?: 'sm' | 'default'
  className?: string
}) {
  const Icon = getCategoryStyle(id).icon
  return (
    <Badge variant="category" size={size} className={cn('cat-scope', className)} style={categoryVars(id)}>
      <Icon aria-hidden />
      {name}
    </Badge>
  )
}

/** Square category icon tile (explore grid, list rows). */
export function CategoryIcon({ id, className }: { id: string; className?: string }) {
  const Icon = getCategoryStyle(id).icon
  return (
    <span
      aria-hidden
      className={cn('cat-scope grid size-10 place-items-center rounded-xl bg-cat-soft text-cat-fg', className)}
      style={categoryVars(id)}
    >
      <Icon className="size-5" />
    </span>
  )
}
