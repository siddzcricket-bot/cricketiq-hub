import { pageMetadata } from '@/features/seo/catalog'
import Link from 'next/link'

const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? ''
const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const sections = [
  [
    'Get in touch',
    'For suggestions, corrections, technical issues, privacy requests or content concerns, use the project contact channel below when available.',
  ],
  [
    'Help us investigate',
    'Include the relevant page address, a short description and steps to reproduce any issue. Never share passwords, authentication codes or private account details.',
  ],
  [
    'Contact availability',
    hasEmail
      ? 'Use the email address below to contact CricketIQ.'
      : 'A dedicated support email has not yet been published.',
  ],
]
export default function Page() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <Link href="/" className="text-sm text-orange-500 cricket-inline-action">
        CricketIQ Hub
      </Link>
      <h1 className="mt-3 text-4xl font-black sm:text-5xl">Contact Us</h1>
      <p className="mt-4 text-lg text-ink-400">We welcome feedback from cricket fans.</p>
      <div className="mt-8 space-y-6">
        {hasEmail && (
          <a
            href={'mailto:' + email}
            className="block rounded-lg border border-blue-500 p-4 text-blue-400"
          >
            {email}
          </a>
        )}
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
    </article>
  )
}

export const metadata = pageMetadata('/contact-us')
