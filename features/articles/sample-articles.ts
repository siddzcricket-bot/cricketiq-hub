import type { Article } from '@/types/article'

// DEMO CONTENT: placeholder articles. Replaced by database content in Phase 4.
export const sampleArticles: Article[] = [
  {
    id: '1',
    title: 'How to Read a Test Match Scorecard',
    slug: 'how-to-read-a-test-scorecard',
    summary:
      'A beginner-friendly walkthrough of the columns in a Test scorecard and what each one tells you about the match.',
    category: 'Test Cricket',
    author: 'CricketIQ Editorial',
    publishedAt: '2026-12-01',
    readMinutes: 5,
    isFeatured: true,
  },
  {
    id: '2',
    title: 'Sample: Why Powerplay Overs Matter in T20s',
    slug: 'why-powerplay-overs-matter',
    summary:
      'A short look at how fielding restrictions in the early overs shape the way teams plan their batting and bowling.',
    category: 'T20 International',
    author: 'CricketIQ Editorial',
    publishedAt: '2026-12-03',
    readMinutes: 4,
  },
  {
    id: '3',
    title: 'Sample: Understanding Auction Purses in the IPL',
    slug: 'understanding-ipl-auction-purses',
    summary:
      'What a franchise purse is, why it limits squad building, and how teams balance overseas and domestic players.',
    category: 'IPL',
    author: 'CricketIQ Editorial',
    publishedAt: '2026-12-05',
    readMinutes: 6,
  },
  {
    id: '4',
    title: 'Sample: A Quick Guide to Cricket Records',
    slug: 'guide-to-cricket-records',
    summary:
      'How cricket records are kept and verified, and why the same record can be described in different ways.',
    category: 'Records & Statistics',
    author: 'CricketIQ Editorial',
    publishedAt: '2026-12-08',
    readMinutes: 3,
  },
]