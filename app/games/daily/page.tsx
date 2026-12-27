import { pageMetadata } from '@/features/seo/catalog'
import Daily from './daily'
export default function Page() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-5">
      <h1 className="text-4xl font-black">Daily Cricket Challenge</h1>
      <Daily />
    </div>
  )
}

export const metadata = pageMetadata('/games/daily')
