import Link from 'next/link'
import { ClipboardList, Copy, History, ListChecks, Trash2, UploadCloud } from 'lucide-react'

const items = [
  { id: 'bank', label: 'All questions', href: '/admin/quiz', icon: ListChecks },
  { id: 'import', label: 'Bulk import', href: '/admin/quiz/import', icon: UploadCloud },
  { id: 'history', label: 'Import history', href: '/admin/quiz/history', icon: History },
  { id: 'duplicates', label: 'Duplicate review', href: '/admin/quiz/duplicates', icon: Copy },
  { id: 'trash', label: 'Trash', href: '/admin/quiz?view=trash', icon: Trash2 },
  { id: 'activity', label: 'Activity log', href: '/admin/quiz/activity', icon: ClipboardList },
] as const

export default function QuizManagementNav({ active }: { active: (typeof items)[number]['id'] }) {
  return (
    <nav
      aria-label="Quiz Management"
      className="flex flex-wrap gap-2 rounded-xl border border-navy-700 bg-navy-900 p-2"
    >
      {items.map(({ id, label, href, icon: Icon }) => (
        <Link
          key={id}
          href={href}
          aria-current={active === id ? 'page' : undefined}
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${active === id ? 'bg-blue-500/15 text-blue-400' : 'text-ink-400 hover:bg-navy-800 hover:text-ink-100'}`}
        >
          <Icon size={16} /> {label}
        </Link>
      ))}
    </nav>
  )
}
