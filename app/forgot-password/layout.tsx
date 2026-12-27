import { noIndex } from '@/features/seo/catalog'
export const metadata = { robots: noIndex }
export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
