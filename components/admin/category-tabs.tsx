import Link from 'next/link'

export type Tab = { label: string; count: number; href: string; active: boolean }

export default function CategoryTabs({ tabs, label }: { tabs: Tab[]; label: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          aria-current={tab.active ? 'page' : undefined}
          className={`rounded-full border px-3 py-1.5 text-sm transition ${
            tab.active
              ? 'border-blue-500 bg-blue-500/20 font-semibold text-blue-400'
              : 'border-navy-700 text-ink-400 hover:bg-navy-800 hover:text-white'
          } ${tab.count === 0 && !tab.active ? 'opacity-50' : ''}`}
        >
          {tab.label} <span className="ml-1 text-xs opacity-70">{tab.count}</span>
        </Link>
      ))}
    </nav>
  )
}