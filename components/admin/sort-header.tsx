import Link from 'next/link'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'

type Props = {
  label: string
  href: string
  active: boolean
  direction: 'asc' | 'desc'
}

// A table heading that sorts the list when clicked.
export default function SortHeader({ label, href, active, direction }: Props) {
  const Icon = active ? (direction === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown

  return (
    <th
      scope="col"
      aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}
      className="p-3 font-medium"
    >
      <Link
        href={href}
        className={`inline-flex items-center gap-1 transition hover:text-white ${active ? 'text-white' : ''}`}
      >
        {label}
        <Icon size={14} aria-hidden="true" className={active ? 'text-blue-400' : 'opacity-50'} />
      </Link>
    </th>
  )
}
