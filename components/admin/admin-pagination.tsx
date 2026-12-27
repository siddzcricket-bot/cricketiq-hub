import Link from 'next/link'

type Props = {
  page: number
  total: number
  pageSize: number
  hrefFor: (page: number) => string
}

const button = 'rounded-md border border-navy-700 px-4 py-2 transition hover:bg-navy-800'

export default function AdminPagination({ page, total, pageSize, hrefFor }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null

  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-4 text-sm">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={button}>
          ← Previous
        </Link>
      ) : (
        <span aria-disabled="true" className={`${button} opacity-40`}>
          ← Previous
        </span>
      )}
      <span className="text-ink-400">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={hrefFor(page + 1)} className={button}>
          Next →
        </Link>
      ) : (
        <span aria-disabled="true" className={`${button} opacity-40`}>
          Next →
        </span>
      )}
    </nav>
  )
}
