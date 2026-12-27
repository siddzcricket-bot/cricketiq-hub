import ReactMarkdown from 'react-markdown'
import { articleBlocks } from '@/features/articles/social-embeds'
import SocialPostEmbed from './social-post-embed'

// Renders the article's Markdown text with CricketIQ styling.
export default function ArticleBody({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-5 text-lg leading-relaxed text-ink-100">
      {articleBlocks(markdown).map((block, index) =>
        'post' in block ? (
          <SocialPostEmbed key={index + block.post.url} post={block.post} />
        ) : (
          <div key={index} className="space-y-5">
            <ReactMarkdown
              components={{
                h1: ({ children }) => (
                  <h2 className="pt-4 text-2xl font-bold text-white">{children}</h2>
                ),
                h2: ({ children }) => (
                  <h2 className="pt-4 text-2xl font-bold text-white">{children}</h2>
                ),
                h3: ({ children }) => (
                  <h3 className="pt-2 text-xl font-semibold text-white">{children}</h3>
                ),
                h4: ({ children }) => <h4 className="pt-2 text-lg font-bold">{children}</h4>,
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
              {block.markdown}
            </ReactMarkdown>
          </div>
        ),
      )}
    </div>
  )
}
