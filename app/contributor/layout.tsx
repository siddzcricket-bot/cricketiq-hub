import { Suspense } from 'react'
import { WorkspaceBreadcrumb } from '@/components/navigation/site-navigation'
import { noIndex } from '@/features/seo/catalog'
export const metadata = { robots: noIndex }
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="workspace-contributor"><Suspense fallback={null}><WorkspaceBreadcrumb root="contributor" /></Suspense>{children}</div>
}
