import type { Metadata } from 'next'
import './globals.css'
import Navbar from '@/components/layout/navbar'
import Footer from '@/components/layout/footer'

export const metadata: Metadata = {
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
      </body>
    </html>
  )
}
