import Link from 'next/link'

type Props = {
  label: string
  count: number
  href: string
}

const base =
  'flex items-center justify-between premium-quiz-tile rounded-xl border border-navy-700 bg-navy-900 px-4 py-4 text-sm'

// A browse tile. Categories with no questions yet are shown but can't be opened.
export default function QuizTile({ label, count, href }: Props) {
  if (count === 0) {
    return (
      <div className={`${base} opacity-50`}>
        <span>{label}</span>
        <span className="text-xs text-ink-400">Coming soon</span>
      </div>
    )
  }

  return (
    <Link href={href} className={`${base} transition hover:border-orange-500/60 hover:bg-navy-800`}>
      <span className="font-medium">{label}</span>
      <span className="text-xs text-ink-400">
        {count} {count === 1 ? 'question' : 'questions'}
      </span>
    </Link>
  )
}
