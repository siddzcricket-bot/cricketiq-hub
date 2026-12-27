import { pageMetadata } from '@/features/seo/catalog'
import Link from 'next/link'
export const metadata = pageMetadata('/terms-of-use')
export default function Page() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <h1 className="text-4xl font-bold">Terms of use</h1>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Using CricketIQ</h2>
        <p>
          CricketIQ provides cricket information, educational calculators, games and local
          tournament tools. Verify competition rules and official results before relying on
          estimates. Auctions are simulations, not real-money transactions.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Accounts and contributions</h2>
        <p>
          Keep your account secure. Submit original or authorised content, respect privacy and
          intellectual property, and avoid abusive, misleading or harmful material. Contributions
          are subject to editorial review. Access may be restricted for misuse.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">External services</h2>
        <p>
          External links, social posts and embedded content may be operated by third parties. Their own
          terms and privacy notices apply. CricketIQ does not control their availability or content.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Questions or corrections</h2>
        <p>
          See our{' '}
          <Link href="/contact-us" className="text-blue-400">
            contact page
          </Link>
          ,{' '}
          <Link href="/privacy-policy" className="text-blue-400">
            privacy policy
          </Link>{' '}
          and{' '}
          <Link href="/disclaimer" className="text-blue-400">
            disclaimer
          </Link>
          .
        </p>
      </section>
    </article>
  )
}
