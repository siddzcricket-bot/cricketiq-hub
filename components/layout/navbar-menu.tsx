'use client'

import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Calculator, Gamepad2, Menu, Newspaper, X } from 'lucide-react'
import ThemeToggle from '@/components/layout/theme-toggle'

const links = [
  { href: '/articles', label: 'Articles', icon: Newspaper },
  { href: '/quiz', label: 'Quiz Arena', icon: Gamepad2 },
  { href: '/calculators', label: 'Calculators', icon: Calculator },
  { href: '/tournaments', label: 'Tournaments', icon: Calculator },
  { href: '/games', label: 'Games', icon: Gamepad2 },
  { href: '/history', label: 'History', icon: Newspaper },
]

// Pathname can suspend on a dynamic route when Cache Components are enabled.
function ActiveNavLink({ href, label, icon: Icon }: (typeof links)[number]) {
  const pathname = usePathname()
  return (
    <Link
      href={href}
      aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}
      className="cricket-nav-link"
    >
      <Icon size={15} aria-hidden="true" />
      {label}
    </Link>
  )
}

// Keep a single set of navigation/account controls. Desktop shows them inline;
// smaller viewports use a disclosure panel instead of wrapping onto a new row.
export default function NavbarMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function dismiss(event: Event) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])

  function closeMenu(restoreFocus = false) {
    setOpen(false)
    if (restoreFocus) toggleRef.current?.focus()
  }

  return (
    <div
      ref={menuRef}
      className="cricket-nav-menu"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          closeMenu(true)
        }
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        aria-controls="cricket-nav-content"
        className="cricket-nav-icon-button cricket-nav-toggle"
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        <span>Menu</span>
      </button>

      <div
        id="cricket-nav-content"
        data-open={open}
        className="cricket-nav-content"
        onClick={(event) => {
          // Links, including streamed account links, close the mobile panel.
          if (event.target instanceof Element && event.target.closest('a[href]')) closeMenu()
        }}
        onSubmitCapture={() => closeMenu()}
      >
        <ul className="cricket-nav-links">
          {links.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Suspense
                fallback={
                  <Link href={href} className="cricket-nav-link">
                    <Icon size={15} aria-hidden="true" />
                    {label}
                  </Link>
                }
              >
                <ActiveNavLink href={href} label={label} icon={Icon} />
              </Suspense>
            </li>
          ))}
        </ul>

        <div className="cricket-nav-utilities">
          <ThemeToggle />
          {children}
        </div>
      </div>
    </div>
  )
}
