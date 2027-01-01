import type { Metadata } from 'next'
import { SITE_URL } from '@/lib/site'

// The canonical DLS and tournament tools already have their own routes;
// additional calculator URLs reuse the existing calculation components.
export const calculatorPages = [
  {
    id: 'run-rate',
    title: 'Cricket run rate and required run rate calculator',
    description:
      'Calculate current run rate and the required scoring rate from runs, target and overs remaining.',
    formula:
      'Current run rate = runs ÷ overs faced. Required rate = runs needed ÷ overs remaining.',
    example:
      'At 120 after 15 overs chasing 181 in 20 overs, the current rate is 8 and the required rate is 12.2 runs per over.',
    question: 'How do I enter partial overs?',
    answer: 'Enter 12.3 for 12 overs and three legal balls, not 12.3 decimal overs.',
  },
  {
    id: 'net-run-rate',
    title: 'Cricket net run rate (NRR) calculator',
    description: 'Calculate tournament net run rate using runs scored, conceded and legal overs.',
    formula:
      'NRR = (total runs scored ÷ total overs faced) − (total runs conceded ÷ total overs bowled).',
    example: '150 runs in 20 overs and 140 conceded in 20 overs gives an NRR of +0.50.',
    question: 'What happens when a team is all out?',
    answer:
      'Use the full innings quota where the competition requires it. Rain-affected results must follow competition-specific NRR rules.',
  },
  {
    id: 'batting',
    title: 'Cricket batting average and strike rate calculator',
    description:
      'Calculate batting average and batting strike rate from runs, innings, not outs and balls faced.',
    formula: 'Average = runs ÷ dismissals. Strike rate = runs × 100 ÷ balls faced.',
    example:
      '420 runs, 12 innings, two not outs and 300 balls gives an average of 42 and strike rate of 140.',
    question: 'Does a not-out count as a dismissal?',
    answer: 'No. Subtract not outs from innings before calculating batting average.',
  },
  {
    id: 'bowling',
    title: 'Cricket bowling average and economy calculator',
    description:
      'Calculate bowling average and economy rate from runs conceded, wickets and overs bowled.',
    formula: 'Average = runs conceded ÷ wickets. Economy = runs conceded ÷ overs bowled.',
    example:
      '120 runs conceded, eight wickets and 40 overs gives a bowling average of 15 and economy of 3.',
    question: 'What if no wickets have been taken?',
    answer:
      'The bowling average is undefined, but economy can still be calculated if legal balls were bowled.',
  },
] as const

export const publicPages = [
  [
    '/',
    'CricketIQ – Cricket articles, quizzes and calculators',
    'Explore cricket analysis, history, quizzes, calculators and tournament management.',
  ],
  [
    '/articles',
    'Cricket articles and analysis',
    'Read cricket stories, opinions, statistics and history.',
  ],
  [
    '/calculators',
    'Cricket calculators hub',
    'Calculate net run rate, required run rate, batting and bowling figures, and educational rain targets.',
  ],
  [
    '/dls',
    'Duckworth–Lewis cricket target calculator',
    'Estimate revised targets for rain-affected matches using an educational Standard Edition calculation, not official DLS.',
  ],
  [
    '/tournaments',
    'Cricket tournament manager, fixtures and points table',
    'Organise local cricket fixtures, record results and calculate points tables and net run rate.',
  ],
  ['/quiz', 'Cricket quiz arena', 'Test cricket knowledge by format, era and difficulty.'],
  ['/download', 'Download CricketIQ Quiz', 'Discover the CricketIQ Quiz mobile app and upcoming Android and iOS releases.'],
  [
    '/games',
    'Cricket games',
    'Play cricket quizzes, player guessing games and auction simulations.',
  ],
  ['/games/daily', 'Daily cricket challenge', 'Test your cricket knowledge with a daily quiz.'],
  [
    '/games/guess',
    'Guess the cricketer',
    'Identify cricketers using clues and multiple-choice answers.',
  ],
  [
    '/games/auction',
    'IPL auction simulator',
    'Build cricket squads in a simulated franchise auction.',
  ],
  [
    '/history',
    'On this day in cricket history',
    'Discover historic cricket matches, records and milestones by date.',
  ],
  ['/about-us', 'About CricketIQ', 'Learn about the independent CricketIQ platform.'],
  [
    '/contact-us',
    'Contact CricketIQ',
    'Find CricketIQ support and information about editorial corrections.',
  ],
  ['/privacy-policy', 'Privacy policy', 'How CricketIQ handles information and optional services.'],
  ['/disclaimer', 'Disclaimer', 'Understand the limitations of CricketIQ content and tools.'],
  ['/terms-of-use', 'Terms of use', 'Guidelines for using CricketIQ and contributing content.'],
  ...calculatorPages.map(
    (tool) => ['/calculators/' + tool.id, tool.title, tool.description] as const,
  ),
] as const

export const privatePrefixes = [
  '/admin',
  '/contributor',
  '/profile',
  '/bookmarks',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/rooms',
  '/quiz/play',
  '/games/auction/automatic',
  '/auth',
  '/api',
]
export const noIndex = { index: false, follow: false }

export function pageMetadata(path: string, title?: string, description?: string): Metadata {
  const entry = publicPages.find((page) => page[0] === path.split('?')[0])
  const name = title ?? entry?.[1] ?? 'CricketIQ'
  const detail = description ?? entry?.[2] ?? ''
  return {
    title: path === '/' ? { absolute: name } : name,
    description: detail,
    alternates: { canonical: SITE_URL + path },
    openGraph: {
      title: name,
      description: detail,
      url: SITE_URL + path,
      siteName: 'CricketIQ',
      type: 'website',
    },
    twitter: { card: 'summary', title: name, description: detail },
  }
}
