import Link from 'next/link'
import { archiveHref, type ArchiveFilters } from '@/features/articles/filters'

type Props = {
  filters: ArchiveFilters
  total: number
  pageSize: number
}

const buttonClass = 'rounded-md border border-navy-700 px-4 py-2 transition hover:bg-navy-800'

export default function ArticlePagination({ filters, total, pageSize }: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  if (totalPages <= 1) return null

  const hasPrevious = filters.page > 1
  const hasNext = filters.page < totalPages

  return (
    <nav
      aria-label="Article Pages"
      className="mt-10 flex items-center justify-center gap-4 text-sm"
    >
      {hasPrevious ? (
        <Link href={archiveHref(filters, { page: filters.page - 1 })} className={buttonClass}>
          ← Previous
        </Link>
      ) : (
        <span aria-disabled="true" className={`${buttonClass} opacity-40`}>
          ← Previous
        </span>
      )}

      <span className="text-ink-400">
        Page {filters.page} of {totalPages}
      </span>

      {hasNext ? (
        <Link href={archiveHref(filters, { page: filters.page + 1 })} className={buttonClass}>
          Next →
        </Link>
      ) : (
        <span aria-disabled="true" className={`${buttonClass} opacity-40`}>
          Next →
        </span>
      )}
    </nav>
  )
}
