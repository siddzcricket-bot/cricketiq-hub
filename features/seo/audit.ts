import { publicPages } from './catalog'
import { SITE_URL } from '@/lib/site'

export type AuditArticle = {
  id: number
  slug: string
  title: string
  summary: string | null
  seo_title: string | null
  seo_description: string | null
  cover_image_url: string | null
  body_markdown: string
  status: string
  updated_at?: string
}
export function auditArticle(
  article: AuditArticle,
  titles: Map<string, number>,
  paths: Set<string>,
) {
  const title = (article.seo_title || article.title).trim()
  const description = (article.seo_description || article.summary || '').trim()
  const issues: string[] = []
  if (!title) issues.push('Missing title')
  else if (title.length > 65) issues.push('Long search title')
  if (!description) issues.push('Missing description')
  else if (description.length > 170) issues.push('Long search description')
  if (!article.cover_image_url) issues.push('No cover image')
  if ((titles.get(title.toLowerCase()) ?? 0) > 1) issues.push('Duplicate search title')
  const broken = new Set<string>()
  for (const match of article.body_markdown.matchAll(/\]\(([^\s)]+)(?:\s+[^)]*)?\)/g)) {
    const target = match[1].replace(/^<|>$/g,'')
    if (!target.startsWith('/') && !target.startsWith(SITE_URL + '/')) continue
    try {
      const url = new URL(target, SITE_URL)
      if (url.origin !== new URL(SITE_URL).origin) continue
      const path = url.pathname.replace(/\/$/, '') || '/'
      // Known dynamic routes and account/navigation pages are not classified
      // as broken. This is a catalog check, not a remote HTTP crawler.
      if (
        !paths.has(path) &&
        !/^\/(authors|articles\/category|admin|contributor|auth|api)(\/|$)/.test(path)
      )
        broken.add(path)
    } catch {}
  }
  if (broken.size) issues.push('Review internal links')
  return { article, title, description, issues, broken: [...broken] }
}
export const auditPaths = new Set([
  ...publicPages.map((page) => page[0]),
  '/tools',
  '/login',
  '/signup',
  '/rooms',
  '/profile',
  '/bookmarks',
  '/quiz/play',
  '/games/auction/automatic',
  '/forgot-password',
  '/reset-password',
])
