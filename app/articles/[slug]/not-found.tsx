import Link from 'next/link'

export default function ArticleNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-bold">Article not found</h1>
      <p className="mt-3 text-ink-400">
        This article may have been moved, unpublished, or the link is wrong.
      </p>
      <Link
        href="/articles"
        className="mt-6 inline-block rounded-md bg-orange-500 px-5 py-2.5 font-semibold text-white hover:bg-orange-400"
      >
        Browse all articles
      </Link>
    </div>
  )
}
