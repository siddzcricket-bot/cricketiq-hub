import Link from 'next/link'
import { ADS_ENABLED } from '@/features/ads/config'

// Every public page, grouped for the footer. Add new pages here.
const footerGroups = [
  {
    title: 'Read',
    links: [
      { href: '/articles', label: 'Articles' },
      { href: '/history', label: 'On this day' },
    ],
  },
  {
    title: 'Play',
    links: [
      { href: '/quiz', label: 'Quiz Arena' },
      { href: '/games', label: 'Games' },
      { href: '/games/daily', label: 'Daily challenge' },
      { href: '/games/guess', label: 'Guess the cricketer' },
      { href: '/games/auction', label: 'Auction simulator' },
      { href: '/rooms', label: 'Multiplayer rooms' },
    ],
  },
  {
    title: 'Tools',
    links: [
      { href: '/calculators', label: 'Cricket Calculators' },
      { href: '/dls', label: 'DLS Calculator' },
      { href: '/tournaments', label: 'Tournament manager' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about-us', label: 'About Us' },
      { href: '/contact-us', label: 'Contact Us' },
      { href: '/privacy-policy', label: 'Privacy Policy' },
      ...(ADS_ENABLED
        ? [{ href: '/privacy-policy#advertising-preferences', label: 'Advertising preferences' }]
        : []),
      { href: '/disclaimer', label: 'Disclaimer' },
      { href: '/terms-of-use', label: 'Terms of use' },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/login', label: 'Sign in' },
      { href: '/signup', label: 'Create account' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-navy-700 bg-navy-900">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="sm:col-span-2 lg:col-span-3 xl:col-span-1">
          <p className="text-lg font-bold">
            Cricket<span className="text-orange-500">IQ</span>
          </p>
          <p className="mt-2 text-sm text-ink-400">
            THE SMARTER SIDE OF CRICKET. Stories. Quizzes. Analytics. Cricket Calculators.
          </p>
        </div>

        {footerGroups.map((group) => (
          <nav
            key={group.title}
            aria-label={`${group.title} links`}
            className="flex flex-col gap-2 text-sm"
          >
            <p className="font-semibold text-ink-100">{group.title}</p>
            {group.links.map((link) => (
              <Link key={link.href} href={link.href} className="text-ink-400 hover:text-white">
                {link.label}
              </Link>
            ))}
          </nav>
        ))}
      </div>

      <p className="border-t border-navy-700 px-4 py-4 text-center text-xs text-ink-400">
        © 2026 CricketIQ. Independent cricket platform.
      </p>
    </footer>
  )
}
