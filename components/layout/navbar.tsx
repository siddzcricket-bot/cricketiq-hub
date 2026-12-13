import ThemeToggle from '@/components/layout/theme-toggle'
import { Suspense } from 'react'
import Link from 'next/link'
import { Calculator, Gamepad2, Newspaper } from 'lucide-react'
import AuthButton from '@/components/layout/auth-button'

const links = [
  { href: '/articles', label: 'Articles', icon: Newspaper },
  { href: '/quiz', label: 'Quiz Arena', icon: Gamepad2 },
  { href: '/calculators', label: 'Calculators', icon: Calculator },
  { href: '/tournaments', label: 'Tournaments', icon: Calculator },
  { href: '/games', label: 'Games', icon: Gamepad2 },
  { href: '/history', label: 'History', icon: Newspaper },
]

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-navy-700 bg-navy-900/90 backdrop-blur">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3"
      >
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-full cricket-brand-ball text-white">
          </span>
          <span>
            Cricket<span className="text-orange-500">IQ</span>
          </span>
        </Link>

        <ul className="flex flex-wrap items-center gap-1 text-sm">
          {links.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex items-center gap-1.5 rounded-md px-3 py-2 text-ink-400 transition hover:bg-navy-800 hover:text-white"
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}

          <li><ThemeToggle /></li>
          <li>
            <Suspense
              fallback={
                <span
                  aria-hidden="true"
                  className="block h-9 w-20 animate-pulse rounded-md bg-navy-800"
                />
              }
            >
              <AuthButton />
            </Suspense>
          </li>
        </ul>
      </nav>
      <div className="cricket-stripe" />
    </header>
  )
}