import Link from 'next/link'
import { Smartphone, Download, Apple, Trophy, Users, WifiOff } from 'lucide-react'

export const metadata = {
  title: 'Download CricketIQ Quiz | CricketIQ',
  description: 'Discover the CricketIQ Quiz mobile app and upcoming Android and iOS releases.',
}

const features = [
  { icon: Trophy, title: 'Quiz Modes', description: 'Country quizzes, daily challenges and personal progress.' },
  { icon: Users, title: 'Friendly Challenge', description: 'Private rooms, six-character codes and chat.' },
  { icon: WifiOff, title: 'Offline Practice', description: 'Save rounds and play without an internet connection.' },
]

export default function DownloadPage() {
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
    <header className="premium-home-hero rounded-2xl p-6 sm:p-8">
      <div className="premium-module-icon"><Smartphone size={26} aria-hidden="true" /></div>
      <h1 className="mt-4 text-3xl font-black sm:text-4xl">CricketIQ Quiz</h1>
      <p className="mt-2 max-w-xl text-ink-400">Take cricket trivia with you. Play solo, challenge friends, and download practice rounds for offline play.</p>
      <Link href="/quiz" className="premium-cta mt-5">Play on the Website</Link>
    </header>
    <div className="grid gap-4 sm:grid-cols-2">
      <section className="premium-module space-y-3">
        <Smartphone size={30} className="text-orange-400" aria-hidden="true" />
        <h2 className="text-xl font-bold">Android</h2>
        <p className="text-sm text-ink-400">The Android test APK will be available here when the build is ready.</p>
        <button type="button" disabled className="premium-secondary cursor-not-allowed opacity-60"><Download size={18} /> APK Coming Soon</button>
      </section>
      <section className="premium-module space-y-3">
        <Apple size={30} className="text-blue-400" aria-hidden="true" />
        <h2 className="text-xl font-bold">iOS</h2>
        <p className="text-sm text-ink-400">An iOS test release is planned. Android APKs cannot be installed on iPhone or iPad.</p>
        <button type="button" disabled className="premium-secondary cursor-not-allowed opacity-60"><Download size={18} /> iOS Coming Soon</button>
      </section>
    </div>
    <section className="grid gap-3 sm:grid-cols-3" aria-label="App Features">
      {features.map(({icon:Icon,title,description}) => <div key={title} className="premium-module"><Icon size={24} className="text-blue-400" /><h2 className="mt-2 font-bold">{title}</h2><p className="text-sm text-ink-400">{description}</p></div>)}
    </section>
  </main>
}
