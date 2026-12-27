import { searchConsoleReport } from '@/features/seo/search-console'
import { readSettings } from '@/features/articles/editorial-blocks'
import { calculateSeoScore } from '@/features/articles/seo-score'
import { connection } from 'next/server'
import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/features/admin/auth'
import { auditArticle, auditPaths, type AuditArticle } from '@/features/seo/audit'
import { publicPages } from '@/features/seo/catalog'
import { SITE_URL } from '@/lib/site'
import { Metric, panel } from '@/components/auction/ui'

export const metadata = { title: 'SEO dashboard', robots: { index: false, follow: false } }
const tabs = [
  'Overview',
  'Pages',
  'Articles',
  'Sitemap',
  'Redirects',
  'Links',
  'Search performance',
  'Settings',
] as const
type Props = { searchParams: Promise<{ tab?: string; q?: string; status?: string; page?: string }> }
function currentAuditTime() { return Date.now() }
async function Content({ searchParams }: Props) {
  await connection()
  const { supabase } = await requireAdmin()
  const query = await searchParams
  const tab =
    tabs.find((item) => item.toLowerCase().replaceAll(' ', '-') === query.tab) ?? 'Overview'
  const searchReport = tab === 'Search performance' ? await searchConsoleReport() : null
  // Limit body scans to 100 articles per request to avoid expensive Worker
  // rendering. Accurate totals come from a separate count; scope is explicit.
  const { data, error, count } = await supabase
    .from('articles')
    .select(
      'id,slug,title,summary,seo_title,seo_description,cover_image_url,body_markdown,status,updated_at',
      { count: 'exact' },
    )
    .order('id', { ascending: false })
    .limit(100)
  if (error)
    return (
      <p role="alert" className="text-red-400">
        Unable to load SEO audit: {error.message}
      </p>
    )
  const rows = (data ?? []) as AuditArticle[]
  const titles = new Map<string, number>(),
    paths = new Set<string>(auditPaths)
  for (const article of rows) {
    const title = (article.seo_title || article.title).trim().toLowerCase()
    titles.set(title, (titles.get(title) ?? 0) + 1)
    if (article.status === 'published') paths.add('/articles/' + article.slug)
  }
  const keywords = new Map<string,number>()
  for(const article of rows){const k=readSettings(article.body_markdown).focusKeyword?.trim().toLowerCase();if(k)keywords.set(k,(keywords.get(k)??0)+1)}
  const now = currentAuditTime()
  const audited = rows.map((article) => {
    const result=auditArticle(article,titles,paths)
    const settings=readSettings(article.body_markdown)
    const focus=settings.focusKeyword??''
    const score=calculateSeoScore({title:result.title,description:result.description,slug:article.slug,markdown:article.body_markdown,coverImage:article.cover_image_url??'',focusKeyword:focus,exactKeyword:settings.exactKeyword})
    if(!focus)result.issues.push('No focus keyword')
    if((keywords.get(focus.trim().toLowerCase())??0)>1)result.issues.push('Shared focus keyword')
    const stale=article.status==='published' && !!article.updated_at && now-Date.parse(article.updated_at)>180*86400000
    if(stale)result.issues.push('Review freshness (180+ days)')
    return {...result,score:score?.score,focus,stale}
  })
  const published = audited.filter((row) => row.article.status === 'published')
  const incomplete = published.filter((row) => row.issues.length)
  const links = published.flatMap((row) => row.broken.map((path) => ({ row, path })))
  const term = (query.q ?? '').toLowerCase().slice(0, 100)
  const filtered = audited.filter(
    (row) =>
      (!term || row.title.toLowerCase().includes(term) || row.article.slug.includes(term)) &&
      (!query.status ||
        (query.status === 'issues' ? row.issues.length > 0 : query.status === 'low-score' ? row.score !== undefined && row.score < 50 : query.status === 'stale' ? row.stale : row.article.status === query.status)),
  )
  const page = Math.max(
    1,
    Math.min(Math.ceil(filtered.length / 25) || 1, Number.parseInt(query.page ?? '1') || 1),
  )
  const route = (name: string) => '/admin/seo?tab=' + name.toLowerCase().replaceAll(' ', '-')
  const settings = [
    ['Canonical site URL', SITE_URL],
    [
      'Search Console verification',
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? 'Configured' : 'Not configured',
    ],
    [
      'Google Analytics',
      /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '')
        ? 'Configured (optional consent)'
        : 'Not configured',
    ],
    [
      'AdSense publisher ID',
      /^ca-pub-\d{16}$/.test(process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID ?? '')
        ? 'Configured'
        : 'Not configured',
    ],
    ['Support email', process.env.NEXT_PUBLIC_SUPPORT_EMAIL ? 'Configured' : 'Not configured'],
  ]
  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-blue-400">
        Admin dashboard
      </Link>
      <header>
        <h1 className="text-3xl font-extrabold">SEO & search visibility</h1>
        <p className="text-ink-400">
          Review indexable URLs, editorial metadata and internal link health.
        </p>
      </header>
      <nav className="flex flex-wrap gap-2">
        {tabs.map((item) => (
          <Link
            key={item}
            href={route(item)}
            aria-current={tab === item ? 'page' : undefined}
            className={
              'rounded-lg border px-3 py-2 text-sm font-semibold hover:border-blue-500 ' +
              (tab === item ? 'border-orange-500 bg-navy-800' : 'border-navy-700')
            }
          >
            {item}
          </Link>
        ))}
      </nav>
      {(count ?? 0) > rows.length && (
        <p className="text-sm text-orange-400">
          Audit covers the latest {rows.length} of {count} articles. Link and duplicate checks may
          be incomplete.
        </p>
      )}
      {tab === 'Overview' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Public landing pages" value={publicPages.length} />
            <Metric label="Published articles scanned" value={published.length} />
            <Metric label="Published with suggestions" value={incomplete.length} />
            <Metric label="Internal links to review" value={links.length} />
          </div>
          <section className={panel}>
            <h2 className="text-xl font-bold">Recommended next steps</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Resolve metadata suggestions in Articles.</li>
              <li>Submit the XML sitemap through Google Search Console.</li>
              <li>Review content quality and add original articles regularly.</li>
              <li>Monitor mobile Core Web Vitals and Worker resource limits after deployment.</li>
            </ul>
          </section>
        </>
      )}
      {tab === 'Pages' && (
        <section className={panel + ' overflow-x-auto'}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                <th className="p-2">Page</th>
                <th className="p-2">Canonical path</th>
              </tr>
            </thead>
            <tbody>
              {publicPages.map(([path, title]) => (
                <tr key={path} className="border-t border-navy-700">
                  <td className="p-2">{title}</td>
                  <td className="p-2">
                    <Link className="text-blue-400" href={path}>
                      {path}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {tab === 'Articles' && (
        <section className={panel + ' space-y-4'}>
          <form className="flex flex-wrap gap-2">
            <input type="hidden" name="tab" value="articles" />
            <input
              name="q"
              defaultValue={query.q}
              placeholder="Search title or slug"
              className="rounded border border-navy-700 bg-navy-950 p-2"
            />
            <select
              name="status"
              defaultValue={query.status ?? ''}
              className="rounded border border-navy-700 bg-navy-950 p-2"
            >
              <option value="">All articles</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="issues">With suggestions</option><option value="low-score">SEO score below 50</option><option value="stale">Review freshness</option>
            </select>
            <button className="rounded bg-blue-600 px-4 text-white">Filter</button>
          </form>
          <p className="text-sm text-ink-400">
            {filtered.length} articles · Page {page}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="p-2">Article</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Search title / description</th>
                  <th className="p-2">SEO score / keyword</th><th className="p-2">Suggestions</th>
                  <th className="p-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice((page - 1) * 25, page * 25).map((row) => (
                  <tr key={row.article.id} className="border-t border-navy-700">
                    <td className="p-2 font-semibold">{row.article.title}</td>
                    <td className="p-2">{row.article.status}</td>
                    <td className="p-2">
                      {row.title.length} / {row.description.length} chars
                    </td>
                    <td className="p-2">{row.score ?? "Not scored"}{row.score!==undefined && "/100"}<p className="text-xs text-ink-400">{row.focus}</p></td>
                    <td className="p-2">
                      {row.issues.length ? (
                        <span className="text-orange-400">{row.issues.join(' · ')}</span>
                      ) : (
                        <span className="text-green-400">No issues detected</span>
                      )}
                    </td>
                    <td className="p-2">
                      <Link
                        className="text-blue-400"
                        href={'/admin/articles/' + row.article.id + '/edit'}
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-4 text-blue-400">
            {[page - 1, page + 1]
              .filter((p) => p > 0 && p <= Math.ceil(filtered.length / 25))
              .map((p) => (
                <Link
                  key={p}
                  href={
                    route('Articles') +
                    '&' +
                    new URLSearchParams({
                      q: query.q ?? '',
                      status: query.status ?? '',
                      page: String(p),
                    })
                  }
                >
                  {p < page ? 'Previous' : 'Next'}
                </Link>
              ))}
          </div>
        </section>
      )}
      {tab === 'Sitemap' && (
        <section className={panel + ' space-y-3'}>
          <h2 className="text-xl font-bold">XML sitemap and crawler rules</h2>
          <p>
            Published article, author and category URLs are generated from the public catalog at
            request time.
          </p>
          <p>
            <Link href="/sitemap.xml" target="_blank" className="text-blue-400">
              {SITE_URL}/sitemap.xml
            </Link>
          </p>
          <p>
            <Link href="/robots.txt" target="_blank" className="text-blue-400">
              {SITE_URL}/robots.txt
            </Link>
          </p>
        </section>
      )}
      {tab === 'Redirects' && (
        <section className={panel + ' space-y-3'}>
          <h2 className="text-xl font-bold">Configured permanent redirects</h2>
          <p>
            <code>/tools</code> → <code>/calculators</code> (308)
          </p>
          <p className="text-ink-400">
            Published URLs should remain stable. Redirect rules are managed in next.config.ts; this
            view does not modify production routing.
          </p>
        </section>
      )}
      {tab === 'Links' && (
        <section className={panel + ' space-y-3'}>
          <h2 className="text-xl font-bold">Internal links to review</h2>
          <p className="text-sm text-ink-400">
            Catalog-based audit only. External URLs are not fetched; entries may be valid dynamic
            routes outside the scan.
          </p>
          {links.length ? (
            links.map(({ row, path }) => (
              <p key={row.article.id + path}>
                <Link
                  className="text-blue-400"
                  href={'/admin/articles/' + row.article.id + '/edit'}
                >
                  {row.article.title}
                </Link>{' '}
                — {path}
              </p>
            ))
          ) : (
            <p>No unmatched internal links in the scanned published articles.</p>
          )}
        </section>
      )}
      {tab === 'Search performance' && (
        <section className={panel + ' space-y-3'}>
          <h2 className="text-xl font-bold">Search performance</h2>
          {searchReport?.status==='ready' ? <>
            <p className="text-sm text-ink-400">{searchReport.from} to {searchReport.to} · Web search · Top 30 pages</p>
            {searchReport.total && <div className="grid gap-3 sm:grid-cols-4"><Metric label="Clicks" value={searchReport.total.clicks}/><Metric label="Impressions" value={searchReport.total.impressions}/><Metric label="CTR (%)" value={(searchReport.total.ctr*100).toFixed(1)}/><Metric label="Average position" value={searchReport.total.position.toFixed(1)}/></div>}
            <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Page','Clicks','Impressions','CTR','Position'].map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{searchReport.rows.map((r,i)=><tr key={i} className="border-t border-navy-700"><td className="break-all p-2">{r.keys?.[0]}</td><td className="p-2">{r.clicks}</td><td className="p-2">{r.impressions}</td><td className="p-2">{(r.ctr*100).toFixed(1)}%</td><td className="p-2">{r.position.toFixed(1)}</td></tr>)}</tbody></table></div>
            {!searchReport.rows.length && <p>No search traffic was returned for this period.</p>}
          </> : <p>{searchReport?.status==='unavailable'?'Search Console data is unavailable. Check the property, API access and credentials.':'Connect a verified Search Console property using the server-side read-only service account settings. No search data is imported yet.'}</p>}
          <a
            className="block text-blue-400"
            href="https://search.google.com/search-console"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Google Search Console
          </a>
          <a
            className="block text-blue-400"
            href="https://analytics.google.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Google Analytics
          </a>
          <Link className="text-blue-400" href="/admin/analytics">
            View existing CricketIQ article readership analytics
          </Link>
        </section>
      )}
      {tab === 'Settings' && (
        <section className={panel + ' space-y-3'}>
          {settings.map(([label, value]) => (
            <div
              className="flex flex-wrap justify-between gap-2 border-b border-navy-700 p-2"
              key={label}
            >
              <span>{label}</span>
              <span className="text-ink-400">{value}</span>
            </div>
          ))}
          <p className="text-sm text-ink-400">
            Manage these public environment variables in the deployment configuration. No secret
            credentials are stored here.
          </p>
          <Link href="/ads.txt" className="text-blue-400">
            View ads.txt
          </Link>
        </section>
      )}
    </div>
  )
}
export default function Page(props: Props) {
  return (
    <div className="mx-auto max-w-6xl p-5">
      <Suspense fallback={<p>Loading SEO audit…</p>}>
        <Content {...props} />
      </Suspense>
    </div>
  )
}
