import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-navy-700 bg-navy-900">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <p className="text-lg font-bold">
            Cricket<span className="text-orange-500">IQ</span>
          </p>
          <p className="mt-2 text-sm text-ink-400">
            THE SMARTER SIDE OF CRICKET. Stories. Quizzes. Analytics. Cricket Tools.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-col gap-2 text-sm ">
          <Link href="/articles" className="text-ink-400 hover:text-white">Articles</Link>
          <Link href="/quiz" className="text-ink-400 hover:text-white">Quiz Arena</Link>
          <Link href="/dls" className="text-ink-400 hover:text-white">DLS Calculator</Link>
        </nav>
        <nav aria-label="About and policies" className="flex flex-col gap-2 text-sm sm:items-end">
          <Link href="/about-us" className="text-ink-400 hover:text-white">About Us</Link>
          <Link href="/contact-us" className="text-ink-400 hover:text-white">Contact Us</Link>
          <Link href="/privacy-policy" className="text-ink-400 hover:text-white">Privacy Policy</Link>
          <Link href="/disclaimer" className="text-ink-400 hover:text-white">Disclaimer</Link>
        </nav>
      </div>

      <p className="border-t border-navy-700 px-4 py-4 text-center text-xs text-ink-400">
        © 2026 CricketIQ. Independent cricket platform.
      </p>
    </footer>
  )
}