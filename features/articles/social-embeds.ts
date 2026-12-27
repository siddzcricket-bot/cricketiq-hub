import { parseBlock, visibleBody, type EditorialBlock } from './editorial-blocks.ts'
// Only public, explicitly supported post URLs are stored. Provider snippets
// are parsed as text: their scripts, HTML and attributes are never executed.
export type SocialPlatform = 'X' | 'Facebook' | 'Instagram'
export type SocialPost =
  | { platform: SocialPlatform; url: string }
  | { platform: 'Embed'; url: string; provider: string; layout: 'video' | 'document' }

// Generic embeds use explicitly supported public player/chart/document endpoints.
// The editor never stores arbitrary script, srcdoc, event handler or iframe attributes.
function genericEmbed(url: URL): SocialPost | null {
  const host = url.hostname
  const path = url.pathname
  if (
    [
      'www.youtube.com',
      'youtube.com',
      'www.youtube-nocookie.com',
      'youtube-nocookie.com',
      'youtu.be',
    ].includes(host)
  ) {
    const id =
      host === 'youtu.be'
        ? path.slice(1)
        : path === '/watch'
          ? url.searchParams.get('v')
          : path.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]+)\/?$/)?.[1]
    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
      return {
        platform: 'Embed',
        provider: 'YouTube',
        layout: 'video',
        url: 'https://www.youtube-nocookie.com/embed/' + id,
      }
    }
  }
  if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
    const id = path.match(/^\/(?:video\/)?(\d+)\/?$/)?.[1]
    if (id)
      return {
        platform: 'Embed',
        provider: 'Vimeo',
        layout: 'video',
        url: 'https://player.vimeo.com/video/' + id,
      }
  }
  if (host === 'public.flourish.studio' && /^\/visualisation\/\d+\/(?:embed\/?)?$/.test(path)) {
    return {
      platform: 'Embed',
      provider: 'Flourish',
      layout: 'document',
      url: 'https://public.flourish.studio' + path.replace(/\/embed\/?$/, '/') + 'embed',
    }
  }
  if (host === 'datawrapper.dwcdn.net' && /^\/[a-zA-Z0-9]+\/(?:\d+\/?)?$/.test(path)) {
    return {
      platform: 'Embed',
      provider: 'Datawrapper',
      layout: 'document',
      url: url.origin + path,
    }
  }
  if (
    host === 'docs.google.com' &&
    /^\/(?:document|spreadsheets|presentation)\/d\/e\/[a-zA-Z0-9_-]+\/(?:pub|pubhtml|embed)\/?$/.test(
      path,
    )
  ) {
    // Only publicly published files, not account-specific editors or private documents.
    for (const key of [...url.searchParams.keys()]) {
      if (!['gid', 'single', 'widget', 'headers'].includes(key)) url.searchParams.delete(key)
    }
    url.hash = ''
    return { platform: 'Embed', provider: 'Google Docs', layout: 'document', url: url.toString() }
  }
  return null
}

export function parseSocialPost(input: string): SocialPost | null {
  const decoded = input.replace(/&amp;|&#38;|&#x26;/gi, '&').replace(/&quot;/gi, '"')
  // Prefer explicit iframe sources or provider permalinks in pasted markup.
  // Unrecognized embed URLs are rejected instead of rendering user HTML.
  const iframeSources = [
    ...decoded.matchAll(/<iframe\b[^>]*?\s+src\s*=\s*(['"])(https:\/\/[^'"]+)\1/gi),
  ].map((match) => match[2])
  const candidates = [...iframeSources, ...(decoded.match(/https:\/\/[^\s"'<>\]\)]+/gi) ?? [])]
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
      if (['instagram.com', 'www.instagram.com'].includes(url.hostname)) {
        const match = url.pathname.match(/^\/(p|reel|tv)\/([a-zA-Z0-9_-]+)(?:\/embed)?\/?$/)
        if (match) {
          const kind = match[1]
          const id = match[2]
          return {
            platform: 'Instagram',
            url: 'https://www.instagram.com/' + kind + '/' + id + '/',
          }
        }
      }
      const embedded = genericEmbed(url)
      if (embedded) return embedded
    } catch {
      /* Ignore malformed snippets and try the next URL. */
    }
  }
  return null
}

export type ArticleBlock = { markdown: string } | { post: SocialPost } | { content: EditorialBlock } | { toc: true }

// Standalone markers preserve their position between paragraphs and avoid
// accidentally turning examples inside fenced code blocks into live embeds.
export function articleBlocks(markdown: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = []
  let lines: string[] = []
  let fence = ''
  for (const line of visibleBody(markdown).split(/\r?\n/)) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (marker) {
      if (!fence) fence = marker[1]
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim())
        fence = ''
    }
    const match = !fence && line.match(/^\s*\[\[embed:(https:\/\/[^\s\]]+)\]\]\s*$/)
    const post = match ? parseSocialPost(match[1]) : null
    const content = !fence ? parseBlock(line) : null
    const toc = !fence && line.trim() === "[[toc]]"
    if (post || content || toc) {
      if (lines.join('\n').trim()) blocks.push({ markdown: lines.join('\n') })
      if (post) blocks.push({ post })
      else if (content) blocks.push({ content })
      else if (toc) blocks.push({ toc: true })
      lines = []
    } else lines.push(line)
  }
  if (lines.join('\n').trim()) blocks.push({ markdown: lines.join('\n') })
  return blocks
}
