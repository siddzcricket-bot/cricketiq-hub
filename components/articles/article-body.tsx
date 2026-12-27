import ReactMarkdown from 'react-markdown'
import { articleBlocks } from '@/features/articles/social-embeds'
import EditorialBlockView from './editorial-block'
import SocialPostEmbed from './social-post-embed'

// Renders the article's Markdown text with CricketIQ styling.
export default function ArticleBody({ markdown, promoteGames = false }: { markdown: string; promoteGames?: boolean }) {
  const blocks = articleBlocks(markdown)
  const hasGame = blocks.some(b => 'content' in b && b.content.type === 'game')
  const headings = blocks.flatMap(b => 'markdown' in b ? [...b.markdown.matchAll(/^#{1,4} +(.+)$/gm)].map(m=>m[1].replace(/[*_`]/g,'')) : [])
  const slug = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')
  const counts = new Map<string,number>()
  const ids = headings.map(h=>{const key=slug(h)||'section';const n=(counts.get(key)??0)+1;counts.set(key,n);return n===1?key:key+'-'+n})
  let headingIndex=0
  const nextHeading = () => ids[headingIndex++]
  return (
    <div className="space-y-5 text-lg leading-relaxed text-ink-100">
      {blocks.map((block, index) =>
        'toc' in block ? (<nav key={index} aria-label="Article contents" className="rounded-xl border border-navy-700 p-4"><h2 className="font-bold">Contents</h2><ul className="list-disc pl-6 text-sm">{headings.map((h,i)=><li key={ids[i]}><a href={'#'+ids[i]} className="text-blue-400">{h}</a></li>)}</ul></nav>) : 'content' in block ? <EditorialBlockView key={index} block={block.content} /> : 'post' in block ? (
          <SocialPostEmbed key={index + block.post.url} post={block.post} />
        ) : (
          <div key={index} className="space-y-5">

            <ReactMarkdown
              components={{
                h1: ({ children }) => (
                  <h2 id={nextHeading()} className="scroll-mt-24 pt-4 text-2xl font-bold text-white">{children}</h2>
                ),
                h2: ({ children }) => (
                  <h2 id={nextHeading()} className="scroll-mt-24 pt-4 text-2xl font-bold text-white">{children}</h2>
                ),
                h3: ({ children }) => (
                  <h3 id={nextHeading()} className="scroll-mt-24 pt-2 text-xl font-semibold text-white">{children}</h3>
                ),
                h4: ({ children }) => <h4 id={nextHeading()} className="scroll-mt-24 pt-2 text-lg font-bold">{children}</h4>,
                p: ({ children }) => <p>{children}</p>,
                ul: ({ children }) => <ul className="list-disc space-y-2 pl-6">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal space-y-2 pl-6">{children}</ol>,
                blockquote: ({ children }) => (
                  <blockquote className="border-l-4 border-orange-500 pl-4 italic text-ink-400">
                    {children}
                  </blockquote>
                ),
                a: ({ href, children }) => (
                  <a
                    href={href}
                    className="text-blue-400 cricket-inline-action"
                    rel="noopener noreferrer"
                  >
                    {children}
                  </a>
                ),
              }}
            >
              {block.markdown.replace(/^\s*\[\[toc\]\]\s*$/gm,'')}
            </ReactMarkdown>
          </div>
        ),
      )}
      {promoteGames && !hasGame && <EditorialBlockView block={{ type: 'game', game: 'quiz' }} />}
    </div>
  )
}
