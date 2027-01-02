'use client'

import { useState } from 'react'
import Link from 'next/link'
import ArticleCard from './article-card'
import type { Article } from '@/types/article'

type Category = { name: string; slug: string }
type Props = { articles: Article[]; trendingIds: string[]; categories: Category[] }

// Filter the already-loaded homepage snapshot, without a request per tab click.
export default function HomeStoryGrid({ articles, trendingIds, categories }: Props) {
  const [category, setCategory] = useState('all')
  const activeCategories = categories.filter(c => articles.some(a => a.categorySlug === c.slug))
  const visible = category === 'trending'
    ? trendingIds.flatMap(id => articles.filter(a => a.id === id))
    : category === 'all' ? articles : articles.filter(a => a.categorySlug === category)
  const tabs = [{ slug: 'all', name: 'All' }, { slug: 'trending', name: 'Trending' }, ...activeCategories]
  return <section className="swiss-stories" aria-labelledby="stories-heading">
    <div className="swiss-section-head">
      <h2 id="stories-heading">Latest Stories</h2>
      <Link href="/articles" className="swiss-link" prefetch={false}>All Articles <span aria-hidden="true">↗</span></Link>
    </div>
    <div className="swiss-filters" aria-label="Filter stories">
      {tabs.map(tab => <button key={tab.slug} type="button" aria-pressed={category === tab.slug} onClick={() => setCategory(tab.slug)}>{tab.name}</button>)}
    </div>
    <div className="swiss-story-grid">
      {visible.slice(0, 9).map(article => <ArticleCard article={article} key={article.id} />)}
    </div>
    {!visible.length && <p className="swiss-empty">No published stories in this selection.</p>}
    <Link prefetch={false} href={category === 'trending' ? '/articles?sort=views' : category === 'all' ? '/articles' : '/articles/category/' + category} className="swiss-outline swiss-more">Browse More Stories <span aria-hidden="true">↗</span></Link>
  </section>
}
