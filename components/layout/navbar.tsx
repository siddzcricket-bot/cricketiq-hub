import { Suspense } from 'react'
import Link from 'next/link'
import AuthButton from '@/components/layout/auth-button'
import { GlobalSearch } from '@/components/navigation/site-navigation'
import NavbarMenu from '@/components/layout/navbar-menu'

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-navy-700 bg-navy-900/90 backdrop-blur">
      <nav aria-label="Main Navigation" className="cricket-nav-shell">
        <Link href="/" className="cricket-nav-brand" aria-label="CricketIQ Home">
          <span aria-hidden="true" className="h-8 w-8 shrink-0 rounded-full cricket-brand-ball" />
          <span>
            Cricket<span className="text-orange-500">IQ</span>
          </span>
        </Link>

        {/* Keep auth/role checks on the server. The client menu only controls
            responsive navigation; it does not make permission decisions. */}
        <div className="cricket-nav-search"><GlobalSearch /></div>
        <NavbarMenu>
          <Suspense
            fallback={
              <span
                aria-hidden="true"
                className="cricket-nav-auth-placeholder animate-pulse rounded-md bg-navy-800"
              />
            }
          >
            <AuthButton />
          </Suspense>
        </NavbarMenu>
      </nav>
      <div className="cricket-stripe" />
    </header>
  )
}
