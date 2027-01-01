import { getHomeArticles, getCuratedArticle } from '@/features/articles/queries'
import { historyForDate, todayInIndia } from '@/features/history/data'
import { formatDate } from '@/lib/format-date'
import HeroCarousel, { type HeroSlide } from './hero-carousel'
import { connection } from 'next/server'
export default async function HomeFeatured() {
  await connection()
  const [[latest, trendingArticles], events, curated] = await Promise.all([
    getHomeArticles(),
    historyForDate(todayInIndia()),
    getCuratedArticle(),
  ])
  const trending = trendingArticles.slice(0, 4)
  const featured = curated ?? latest[0],
    popular = trending.find((a) => a.id !== featured?.id) ?? trending[0],
    event = events[0]
  const slides: HeroSlide[] = [
    featured
      ? {
          label: (featured.breaking ? 'Breaking news · ' : 'Featured · ') + featured.category,
          title: featured.title,
          summary: featured.summary,
          meta:
            featured.author +
            ' · ' +
            formatDate(featured.publishedAt) +
            ' · ' +
            featured.readMinutes +
            ' min read',
          href: '/articles/' + featured.slug,
          image: featured.coverImage,
        }
      : {
          label: 'Articles',
          title: 'Explore CricketIQ stories',
          summary: 'Discover cricket analysis, history and opinions.',
          meta: 'Read articles',
          href: '/articles',
        },
    event
      ? {
          label: 'On This Day · ' + event.event_date.slice(0, 4),
          title: event.title,
          summary: event.description || 'Explore historical cricket events on this date.',
          meta: 'View all events today',
          href: '/history',
        }
      : {
          label: 'On This Day in Cricket',
          title: 'Explore cricket history',
          summary: 'Browse published cricket milestones and records by date.',
          meta: 'Browse history',
          href: '/history',
        },
    popular
      ? {
          label: 'Trending · ' + popular.category,
          title: popular.title,
          summary: popular.summary,
          meta: popular.author + ' · ' + formatDate(popular.publishedAt) + ' · ' + popular.readMinutes + ' min read',
          href: '/articles/' + popular.slug,
          image: popular.coverImage,
        }
      : {
          label: 'Trending articles',
          title: 'Find your next cricket story',
          summary: 'Explore cricket articles and discover the latest analysis.',
          meta: 'Browse articles',
          href: '/articles?sort=views',
        },
    {
      label: 'IPL Auction Game',
      title: 'Build your dream IPL squad',
      summary: 'Play against computer-controlled franchises or invite your friends to an auction.',
      meta: 'Explore Auction Arena',
      href: '/games/auction',
    },
  ]
  return <HeroCarousel slides={slides} />
}
