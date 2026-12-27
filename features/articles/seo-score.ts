// Editorial guidance, not a search engine ranking algorithm. Each check has an
// explicit weight so writers can see why their score changes.
export type SeoScoreInput = {
  title: string
  description: string
  slug: string
  markdown: string
  coverImage: string
  focusKeyword: string
  exactKeyword?: string
}

type Check = { label: string; detail: string; weight: number; passed: boolean }

function words(text: string): string[] {
  return (
    text
      .normalize('NFKC')
      .toLocaleLowerCase('en')
      .match(/[\p{L}\p{N}]+/gu) ?? []
  )
}

// Compare whole token sequences rather than matching "IPL" inside "triple".
function occurrences(text: string, keyword: string): number {
  const tokens = words(text)
  const phrase = words(keyword)
  if (!phrase.length) return 0
  let count = 0
  for (let i = 0; i <= tokens.length - phrase.length; i++) {
    if (phrase.every((part, offset) => tokens[i + offset] === part)) {
      count++
      i += phrase.length - 1
    }
  }
  return count
}

function visibleMarkdown(markdown: string): string {
  return markdown
    .replace(/^`{3,}[^\n]*\n[\s\S]*?^`{3,}[^\n]*$/gm, '')
    .replace(/^~{3,}[^\n]*\n[\s\S]*?^~{3,}[^\n]*$/gm, '')
    .replace(/^\s*\[\[(?:editorial|block|embed):[^\n]+\]\]\s*$/gm, '')
    .replace(/!\[[^\]]*\]\([^\n)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^\n)]*\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/https?:\/\/\S+/g, '')
}

export function calculateSeoScore(input: SeoScoreInput) {
  const focus = input.focusKeyword.trim()
  if (!words(focus).length) return null
  const exact = input.exactKeyword?.trim() ?? ''
  const clean = visibleMarkdown(input.markdown)
  const wordCount = words(clean).length
  const intro = clean.split(/\n\s*\n/).find((p) => p.trim() && !/^\s*#/.test(p)) ?? ''
  const headings = clean
    .split('\n')
    .filter((line) => /^\s*#{2,6}\s+\S/.test(line))
    .join('\n')
  const found = occurrences(clean, focus)
  const exactUses = occurrences(clean, exact)
  const images = [...input.markdown.matchAll(/!\[([^\]]*)\]\([^\n)]*\)/g)]
  // Relative internal links are recognizable without performing network requests.
  const hasInternalLink = /(?<!!)\[[^\]]+\]\(<?\/(?!\/)[^\s)]+\)/.test(input.markdown)
  const checks: Check[] = [
    {
      label: 'Focus keyword in search title',
      detail: 'Use the phrase naturally in the SEO title or article title.',
      weight: 15,
      passed: occurrences(input.title, focus) > 0,
    },
    {
      label: 'Focus keyword in description',
      detail: 'Summarize the article clearly and include its topic.',
      weight: 10,
      passed: occurrences(input.description, focus) > 0,
    },
    {
      label: 'Focus keyword in URL slug',
      detail: 'Use a short, descriptive URL without unnecessary words.',
      weight: 10,
      passed: occurrences(input.slug, focus) > 0,
    },
    {
      label: 'Focus keyword in introduction',
      detail: 'Introduce the topic early, where relevant.',
      weight: 10,
      passed: occurrences(intro, focus) > 0,
    },
    {
      label: 'Focus keyword in article',
      detail: 'Discuss the topic in the actual article, rather than only its metadata.',
      weight: 15,
      passed: found > 0,
    },
    {
      label: 'Search title length',
      detail: 'Editorial target: 25–65 characters, including the site name. Not a Google limit.',
      weight: 8,
      passed:
        (input.title.trim() + ' | CricketIQ').length >= 25 &&
        (input.title.trim() + ' | CricketIQ').length <= 65 &&
        Boolean(input.title.trim()),
    },
    {
      label: 'Description length',
      detail: 'Editorial target: 70–160 characters. Use a helpful, concise description.',
      weight: 8,
      passed: input.description.trim().length >= 70 && input.description.trim().length <= 160,
    },
    {
      label: 'Descriptive subheadings',
      detail: 'Use meaningful section headings to make a longer article easier to navigate.',
      weight: 8,
      passed: Boolean(headings.trim()),
    },
    {
      label: 'Relevant internal link',
      detail: 'Where useful, link to a related CricketIQ article or calculator.',
      weight: 6,
      passed: hasInternalLink,
    },
    {
      label: 'Cover image',
      detail: 'Use an appropriate, authorized cover image when available.',
      weight: 5,
      passed: /^https:\/\//i.test(input.coverImage.trim()),
    },
    {
      label: 'Readable article',
      detail: 'Include substantive original text. Short articles can still be useful.',
      weight: 5,
      passed: wordCount >= 100,
    },
  ]
  const score = checks.reduce((total, check) => total + (check.passed ? check.weight : 0), 0)
  return {
    score,
    checks,
    wordCount,
    keywordUses: found,
    exactUses,
    exactProvided: Boolean(words(exact).length),
    imageCount: images.length,
    missingAlt: images.filter((match) => !match[1].trim()).length,
  }
}
