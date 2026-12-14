import { Skeleton, SkeletonText } from '@/components/ui/skeleton'

/** Route loading state: a calm page skeleton in the shape of a typical screen (title, intro, card grid). */
export default function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading page"
      className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14"
    >
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-3 h-9 w-full max-w-md" />
      <SkeletonText className="mt-4 max-w-xl" lines={2} />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}
