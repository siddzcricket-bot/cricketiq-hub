import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateSeoScore, type SeoScoreInput } from '../features/articles/seo-score.ts'

const blank: SeoScoreInput = {
  title: '',
  description: '',
  slug: '',
  markdown: '',
  coverImage: '',
  focusKeyword: 'IPL auction',
}

test('SEO score is unavailable until a meaningful focus keyword is entered', () => {
  assert.equal(calculateSeoScore({ ...blank, focusKeyword: '   ' }), null)
  assert.equal(calculateSeoScore({ ...blank, focusKeyword: '!!!' }), null)
  const score = calculateSeoScore(blank)!
  assert.equal(score.score, 0)
  assert.equal(
    score.checks.reduce((total, check) => total + check.weight, 0),
    100,
  )
})

test('complete editorial metadata and article checks score up to 100 without duplicate stuffing', () => {
  const input = {
    ...blank,
    title: 'IPL auction strategy for cricket teams',
    description:
      'Explore an IPL auction strategy for building a balanced squad and managing budgets during a simulated cricket auction.',
    slug: 'ipl-auction-strategy',
    markdown:
      'The IPL auction helps teams build squads.\n\n## Team planning\n\n' +
      'Choose players with complementary skills and monitor available budgets during the bidding process. '.repeat(
        10,
      ) +
      '\n\n[Try the auction game](/games/auction)',
    coverImage: 'https://images.example.com/cricket.jpg',
    exactKeyword: 'balanced squad',
  }
  const result = calculateSeoScore(input)!
  assert.equal(result.score, 100)
  assert.equal(result.keywordUses, 1)
  assert.equal(result.exactUses, 0)
  assert.equal(calculateSeoScore({ ...input, exactKeyword: 'IPL auction' })!.score, 100)
})

test('focus phrase counts only whole words and visible article text, not embeds or URLs', () => {
  const result = calculateSeoScore({
    ...blank,
    focusKeyword: 'IPL',
    markdown:
      'Triple match, IPL.\n\n[[embed:https://www.instagram.com/p/IPL/]]\n\n[See match](https://example.com/IPL)\n\n```\nIPL\n```\n\n![](https://example.com/IPL.png)',
    exactKeyword: 'IPL',
  })!
  assert.equal(result.keywordUses, 1)
  assert.equal(result.exactUses, 1)
  assert.equal(result.missingAlt, 1)
  assert.equal(
    result.checks.find((check) => check.label === 'Focus keyword in introduction')?.passed,
    true,
  )
})
