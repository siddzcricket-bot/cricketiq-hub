// Article blocks are portable Markdown markers, not executable HTML.
export const games = {
  quiz: { title: 'Cricket Quiz Arena', description: 'Test your cricket knowledge.', href: '/quiz' },
  guess: { title: 'Guess the Player', description: 'Identify the cricketer from the hints.', href: '/games/guess' },
  daily: { title: 'Daily Challenge', description: 'Take on today’s cricket challenge.', href: '/games/daily' },
  auction: { title: 'IPL Auction', description: 'Build your dream squad.', href: '/games/auction' },
  calculators: { title: 'Cricket Calculators', description: 'Explore cricket statistics and scenarios.', href: '/calculators' },
} as const
export type GameKey = keyof typeof games
export const tableKinds = ['Table', 'Player stats', 'Scorecard', 'Points table', 'Playing XI', 'Head-to-head', 'Auction squad', 'Cricket records', 'Match highlights'] as const
export type EditorialBlock =
  | { type: 'game'; game: GameKey }
  | { type: 'table'; title: string; rows: string[][] }
  | { type: 'chart'; title: string; rows: [string, number][] }
  | { type: 'faq'; question: string; answer: string }
  | { type: 'image'; url: string; alt: string; caption: string; credit: string }
export function safeArticleUrl(value: string): string | null {
  const url = value.trim()
  if (!url || /[\s\\<>]/.test(url)) return null
  if (/^\/(?!\/)/.test(url) || /^#[\w-]+$/.test(url)) return url
  try {
    const parsed = new URL(url)
    return ['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : null
  } catch { return null }
}
const short = (value: unknown, max = 300) => typeof value === 'string' && value.length <= max
export function encodeBlock(block: EditorialBlock) {
  return '[[block:' + encodeURIComponent(JSON.stringify(block)) + ']]'
}
export function parseBlock(line: string): EditorialBlock | null {
  const match = line.trim().match(/^\[\[block:([^\s]+)\]\]$/)
  if (!match || match[1].length > 45000) return null
  try {
    const b = JSON.parse(decodeURIComponent(match[1]))
    if (!b || typeof b !== 'object') return null
    if (b.type === 'game' && Object.prototype.hasOwnProperty.call(games, b.game)) return b
    if (b.type === 'faq' && short(b.question) && short(b.answer, 3000) && b.question && b.answer) return b
    if (b.type === 'image' && short(b.url, 2000) && safeArticleUrl(b.url) && short(b.alt) && short(b.caption) && short(b.credit) && b.alt) return b
    if (b.type === 'table' && short(b.title) && Array.isArray(b.rows) && b.rows.length >= 2 && b.rows.length <= 40 && b.rows.every((r: unknown) => Array.isArray(r) && r.length >= 1 && r.length <= 12 && r.length === b.rows[0].length && r.every(c => short(c)))) return b
    if (b.type === 'chart' && short(b.title) && Array.isArray(b.rows) && b.rows.length > 0 && b.rows.length <= 40 && b.rows.every((r: unknown) => Array.isArray(r) && r.length === 2 && short(r[0]) && typeof r[1] === 'number' && Number.isFinite(r[1]) && r[1] >= 0)) return b
  } catch { /* Malformed markers remain ordinary text. */ }
  return null
}
export type EditorialSettings = { focusKeyword?: string; exactKeyword?: string; featured?: boolean; breaking?: boolean; related?: string[]; coauthors?: string; coverAlt?: string; coverCredit?: string }
export function readSettings(markdown: string): EditorialSettings {
  const marker = markdown.match(/^\[\[editorial:([^\n]+)\]\](?:\r?\n|$)/)
  try {
    const s = JSON.parse(decodeURIComponent(marker?.[1] ?? ''))
    return {
      focusKeyword: short(s.focusKeyword, 120) ? s.focusKeyword : '',
      exactKeyword: short(s.exactKeyword, 120) ? s.exactKeyword : '',
      featured: s.featured === true, breaking: s.breaking === true,
      related: Array.isArray(s.related) ? s.related.filter((v: unknown) => typeof v === 'string' && /^[a-z0-9-]{1,120}$/.test(v)).slice(0, 6) : [],
      coauthors: short(s.coauthors) ? s.coauthors : '',
      coverAlt: short(s.coverAlt) ? s.coverAlt : '',
      coverCredit: short(s.coverCredit) ? s.coverCredit : '',
    }
  } catch { return {} }
}
export const visibleBody = (markdown: string) => markdown.replace(/^\[\[editorial:[^\n]+\]\](?:\r?\n){0,2}/, '')
export const withSettings = (markdown: string, settings: EditorialSettings) => '[[editorial:' + encodeURIComponent(JSON.stringify(settings)) + ']]\n\n' + visibleBody(markdown)
