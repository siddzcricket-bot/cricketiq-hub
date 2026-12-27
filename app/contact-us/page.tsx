import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'We welcome feedback from cricket fans.',
}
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
    'A dedicated support email and contact form have not yet been published. This page will be updated when an official support channel is available.',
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
