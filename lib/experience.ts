// Browser-local preferences only. Do not store account information, private URLs,
// room codes, scores or authorization state here.
export const gameLinks = [
  { href: '/quiz', title: 'Quiz Arena', description: 'Test your cricket knowledge' },
  { href: '/games/daily', title: 'Daily Challenge', description: 'A fresh challenge every day' },
  { href: '/games/guess', title: 'Guess the Cricketer', description: 'Identify players from clues' },
  { href: '/games/friends', title: 'Friendly Challenge', description: 'Play a private round with friends' },
  { href: '/games/auction', title: 'IPL Auction Simulator', description: 'Build your dream franchise' },
]
export const publicLinks = [
  ...gameLinks,
  { href: '/articles', title: 'Articles', description: 'Cricket stories, analysis and opinion' },
  { href: '/calculators', title: 'Cricket Calculators', description: 'Run rate, strike rate and more' },
  { href: '/dls', title: 'DLS Calculator', description: 'Rain-adjusted target estimates' },
  { href: '/tournaments', title: 'Tournament Manager', description: 'Fixtures, scores and points table' },
  { href: '/history', title: 'On This Day in Cricket', description: 'Cricket history and milestones' },
  { href: '/download', title: 'Download Quiz App', description: 'CricketIQ mobile application' },
]
export const themes = ['dark', 'light', 'amoled'] as const
export const teams = [
  ['default', 'CricketIQ'], ['india', 'India'], ['australia', 'Australia'], ['england', 'England'],
  ['south-africa', 'South Africa'], ['new-zealand', 'New Zealand'], ['pakistan', 'Pakistan'],
  ['csk', 'Chennai'], ['mi', 'Mumbai'], ['rcb', 'Bengaluru'], ['kkr', 'Kolkata'],
  ['srh', 'Hyderabad'], ['rr', 'Rajasthan'], ['dc', 'Delhi'], ['pbks', 'Punjab'], ['gt', 'Gujarat'], ['lsg', 'Lucknow'],
] as const
export type Reading = { slug: string; title: string; percent: number }
type Experience = { team: string; category: string; avatar: string; recent: string[]; reading: Reading[]; historyEnabled: boolean }
const key = 'cricketiq-experience-v1'
const initial: Experience = { team: 'default', category: '', avatar: 'initials', recent: [], reading: [], historyEnabled: true }
export function getExperience(raw: string): Experience {
  try {
    const data = JSON.parse(raw) as Partial<Experience>
    return {
      team: teams.some(([id]) => id === data.team) ? data.team! : 'default',
      category: typeof data.category === 'string' ? data.category.slice(0, 100) : '',
      avatar: ['initials', 'ball', 'trophy', 'target'].includes(data.avatar ?? '') ? data.avatar! : 'initials',
      recent: Array.isArray(data.recent) ? data.recent.filter(x => gameLinks.some(g => g.href === x)).slice(0, 4) : [],
      historyEnabled: data.historyEnabled !== false,
      reading: Array.isArray(data.reading) ? data.reading.filter(x => x && typeof x.slug === 'string' && /^[a-z0-9-]+$/i.test(x.slug) && typeof x.title === 'string' && Number.isFinite(x.percent)).slice(0, 4) : [],
    }
  } catch { return initial }
}
export function readExperience() { try { return localStorage.getItem(key) || '' } catch { return '' } }
export function subscribeExperience(fn: () => void) {
  window.addEventListener('cricketiq-experience', fn)
  window.addEventListener('storage', fn)
  return () => { window.removeEventListener('cricketiq-experience', fn); window.removeEventListener('storage', fn) }
}
export function updateExperience(update: (current: Experience) => Experience) {
  const next = update(getExperience(readExperience()))
  try {
    localStorage.setItem(key, JSON.stringify(next))
    localStorage.setItem('cricketiq-team', next.team)
  } catch { /* Browsers may disable local storage. */ }
  document.documentElement.dataset.team = next.team
  window.dispatchEvent(new Event('cricketiq-experience'))
}
