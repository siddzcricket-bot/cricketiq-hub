import Link from 'next/link'
import { notFound } from 'next/navigation'
import { calculatorPages, pageMetadata } from '@/features/seo/catalog'
import { BreadcrumbSchema, JsonLd } from '@/components/seo/json-ld'
import { SITE_URL } from '@/lib/site'
import { SingleCalculator } from '../calculators'

type Props = { params: Promise<{ tool: string }> }
export function generateStaticParams() {
  return calculatorPages.map((tool) => ({ tool: tool.id }))
}
export async function generateMetadata({ params }: Props) {
  const { tool } = await params
  const entry = calculatorPages.find((item) => item.id === tool)
  if (!entry) return { title: 'Calculator not found', robots: { index: false } }
  return pageMetadata('/calculators/' + entry.id)
}
export default async function Page({ params }: Props) {
  const { tool } = await params
  const entry = calculatorPages.find((item) => item.id === tool)
  if (!entry) notFound()
  const path = '/calculators/' + tool
  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <Link href="/calculators" className="text-sm text-blue-400">
        All cricket calculators
      </Link>
      <h1 className="text-3xl font-extrabold">{entry.title}</h1>
      <p className="text-ink-400">{entry.description}</p>
      <SingleCalculator id={entry.id} />
      <section className="space-y-3 rounded-xl border border-navy-700 p-5">
        <h2 className="text-xl font-bold">Formula</h2>
        <p>{entry.formula}</p>
        <h2 className="text-xl font-bold">Worked example</h2>
        <p>{entry.example}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">Frequently asked questions</h2>
        <h3 className="font-semibold">{entry.question}</h3>
        <p className="text-ink-400">{entry.answer}</p>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">More cricket tools</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {calculatorPages
            .filter((item) => item.id !== tool)
            .map((item) => (
              <Link
                className="rounded-lg border border-navy-700 p-3 text-blue-400 hover:border-blue-500"
                key={item.id}
                href={'/calculators/' + item.id}
              >
                {item.title}
              </Link>
            ))}
          <Link className="rounded-lg border border-navy-700 p-3 text-blue-400" href="/dls">
            Rain target calculator
          </Link>
          <Link className="rounded-lg border border-navy-700 p-3 text-blue-400" href="/tournaments">
            Tournament points table and fixtures
          </Link>
        </div>
      </section>
      <BreadcrumbSchema
        items={[
          { name: 'Calculators', path: '/calculators' },
          { name: entry.title, path },
        ]}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: entry.title,
          url: SITE_URL + path,
          description: entry.description,
          applicationCategory: 'SportsApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'INR' },
        }}
      />
    </article>
  )
}
