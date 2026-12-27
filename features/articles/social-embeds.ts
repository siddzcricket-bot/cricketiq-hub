// Only public, explicitly supported post URLs are stored. Provider snippets
// are parsed as text: their scripts, HTML and attributes are never executed.
export type SocialPost = { platform: 'X' | 'Facebook'; url: string }

export function parseSocialPost(input: string): SocialPost | null {
  const decoded = input.replace(/&amp;|&#38;|&#x26;/gi, '&').replace(/&quot;/gi, '"')
  const candidates = decoded.match(/https:\/\/[^\s"'<>\]\)]+/gi) ?? []
  for (const candidate of candidates) {
    try {
      let url = new URL(candidate)
      if (url.username || url.password || url.port) continue
      if (
        ['www.facebook.com', 'facebook.com'].includes(url.hostname) &&
        url.pathname === '/plugins/post.php'
      ) {
        url = new URL(url.searchParams.get('href') ?? '')
      }
      if (url.protocol !== 'https:' || url.username || url.password || url.port) continue
      if (['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'].includes(url.hostname)) {
        const match = url.pathname.match(/^\/(?:[a-z0-9_]+|i\/web)\/status\/(\d+)\/?$/i)
        if (match) return { platform: 'X', url: 'https://x.com' + url.pathname.replace(/\/$/, '') }
      }
      if (['facebook.com', 'www.facebook.com', 'm.facebook.com'].includes(url.hostname)) {
        const isPost = /^\/[a-z0-9._-]+\/posts\/[a-z0-9]+\/?$/i.test(url.pathname)
        const isPermalink =
          ['/permalink.php', '/story.php'].includes(url.pathname) &&
          url.searchParams.has('story_fbid') &&
          url.searchParams.has('id')
        const isPhoto = url.pathname === '/photo.php' && url.searchParams.has('fbid')
        if (isPost || isPermalink || isPhoto) {
          url.hostname = 'www.facebook.com'
          url.hash = ''
          for (const key of [...url.searchParams.keys()]) {
            if (!['story_fbid', 'id', 'fbid'].includes(key)) url.searchParams.delete(key)
          }
          return { platform: 'Facebook', url: url.toString() }
        }
      }
    } catch {
      /* Ignore malformed snippets and try the next URL. */
    }
  }
  return null
}

export type ArticleBlock = { markdown: string } | { post: SocialPost }

// Standalone markers preserve their position between paragraphs and avoid
// accidentally turning examples inside fenced code blocks into live embeds.
export function articleBlocks(markdown: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = []
  let lines: string[] = []
  let fence = ''
  for (const line of markdown.split(/\r?\n/)) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (marker) {
      if (!fence) fence = marker[1]
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim())
        fence = ''
    }
    const match = !fence && line.match(/^\s*\[\[embed:(https:\/\/[^\s\]]+)\]\]\s*$/)
    const post = match ? parseSocialPost(match[1]) : null
    if (post) {
      if (lines.join('\n').trim()) blocks.push({ markdown: lines.join('\n') })
      blocks.push({ post })
      lines = []
    } else lines.push(line)
  }
  if (lines.join('\n').trim()) blocks.push({ markdown: lines.join('\n') })
  return blocks
}
