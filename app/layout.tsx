import type { Metadata } from 'next'
import './globals.css'
import Navbar from '@/components/layout/navbar'
import Footer from '@/components/layout/footer'
import { SITE_URL } from '@/lib/site'
import { Suspense } from 'react'
import { AnalyticsLoader } from '@/components/seo/analytics'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  other: /^ca-pub-\d{16}$/.test(process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID ?? '')
    ? { 'google-adsense-account': process.env.NEXT_PUBLIC_ADSENSE_PUBLISHER_ID! }
    : undefined,
  title: {
    default: 'CricketIQ',
    template: '%s | CricketIQ',
  },
  description: 'THE SMARTER SIDE OF CRICKET. Stories. Quizzes. Analytics. Cricket Calculators.',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('cricketiq-theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}catch{}",
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col antialiased">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
        <Suspense fallback={null}>
          <AnalyticsLoader />
        </Suspense>
      </body>
    </html>
  )
}
