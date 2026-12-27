import { pageMetadata } from '@/features/seo/catalog'
import Link from 'next/link'
import { AnalyticsPreferences } from '@/components/seo/analytics'
import { AdvertisingPreferences } from '@/components/ads/preferences'

const sections = [
  [
    'Information we process',
    'If you register, our authentication provider Supabase processes your first and last names, country, optional phone number, email and authentication credentials. Account profiles, quiz activity and shared room participation may be stored to provide the service.',
  ],
  [
    'Public and shared information',
    'Public rooms expose their scores, bids and results; private auction rooms and team workspaces are restricted by membership. Approved contributors can opt to publish their author name, bio and photo. Do not enter confidential information in public content.',
  ],
  [
    'Cookies and browser storage',
    'Authentication cookies support sign-in. Browser storage may retain theme preferences, local tournament data and game progress. Clearing browser data may remove locally saved progress. A random reader cookie helps deduplicate article views. Signed-in visits use a pseudonymous account-derived key; individual visitor keys are not shown in author analytics.',
  ],
  [
    'Why we use information',
    'Information supports account access, game functionality, shared scores and auctions, security, article view analytics, editorial applications, moderation history, bookmarks and troubleshooting. Hosting and database providers may process technical information necessary to deliver the service.',
  ],
  [
    'Advertising',
    'When advertising is enabled, ads may appear automatically in supported regions. In other or unknown regions, optional ads require an affirmative choice. Adsterra and its advertising partners may receive device, browser, IP address and advertising interaction information, and use cookies or similar technologies for delivery and measurement. We use the country code supplied by our hosting provider to select a regional advertising preference, and remember your choice in browser storage. You can decline ads below; this stops new ad loads but does not erase information already collected by a third party. We do not intentionally pass your CricketIQ account details to the ad provider.',
  ],
  [
    'Optional analytics and embedded posts',
    'If you enable optional Google Analytics, public page visits may be measured by Google. Embedded X, Facebook, Instagram posts and other third-party content (such as videos, charts and published documents) load only when you choose to show them; those services may receive device and browser information. Their own privacy notices apply.',
  ],
  [
    'Retention and your choices',
    'Stored information may remain until it is deleted or no longer needed. You can sign out and clear local browser storage. For access, correction or deletion requests, see Contact Us; a dedicated request channel is not yet available.',
  ],
  [
    'Children and changes',
    'Avoid sharing personal information about children in public rooms. This notice may change as the platform develops. Review it before using new features.',
  ],
]
export default function Page() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <Link href="/" className="text-sm text-orange-500 cricket-inline-action">
        CricketIQ Hub
      </Link>
      <h1 className="mt-3 text-4xl font-black sm:text-5xl">Privacy Policy</h1>
      <p className="mt-4 text-lg text-ink-400">
        How CricketIQ Hub handles information. Last updated: 27 December 2026.
      </p>
      <div className="mt-8 space-y-6">
        {sections.map(([heading, body]) => (
          <section
            key={heading}
            className="rounded-xl border border-navy-700 bg-navy-900 p-5 sm:p-7"
          >
            <h2 className="text-xl font-bold">{heading}</h2>
            <p className="mt-3 leading-relaxed text-ink-400">{body}</p>
          </section>
        ))}
      </div>
      <div className="mt-6">
        <AdvertisingPreferences />
        <AnalyticsPreferences />
        <a
          href="https://adsterra.com/privacy-policy-managed/"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block text-sm text-blue-400"
        >
          Adsterra privacy policy
        </a>
      </div>
      <Link href="/contact-us" className="mt-6 inline-block text-orange-500 cricket-inline-action">
        Contact Us
      </Link>
    </article>
  )
}

export const metadata = pageMetadata('/privacy-policy')
