'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Globe2, ArrowRight } from 'lucide-react'
import { QUIZ_COUNTRIES } from '@/features/quiz/countries'
import { hasAvailableQuiz, quizHref, type QuizAvailability } from '@/features/quiz/filters'

export default function CountryQuizSelector({ rows }: { rows: QuizAvailability[] }) {
  const [country, setCountry] = useState('')
  const [count, setCount] = useState(10)
  const available = QUIZ_COUNTRIES.filter(({ code }) => hasAvailableQuiz(rows, { country: code }))
  return (
    <details className="quiz-selector rounded-2xl border border-navy-700 bg-navy-900">
      <summary className="flex list-none items-center gap-3 p-4 sm:p-5">
        <span className="premium-module-icon"><Globe2 size={23} aria-hidden="true" /></span>
        <div><h2 className="font-bold">World Cricket · by Country</h2><p className="text-sm text-ink-400">Represent your favourite cricket team.</p></div>
      </summary>
      <div className="quiz-selector-body space-y-4 border-t border-navy-700 p-4">
        <label className="block text-sm font-semibold">Country or Team
          <select className="auction-field mt-2 block w-full" value={country} onChange={(event) => setCountry(event.target.value)}>
            <option value="">Choose a Team</option>
            {QUIZ_COUNTRIES.map((team) => <option key={team.code} value={team.code} disabled={!available.some((item) => item.code === team.code)}>{team.flag} {team.name}{available.some((item) => item.code === team.code) ? '' : ' — coming soon'}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Round Length
          <select className="auction-field mt-2 block w-full" value={count} onChange={(event) => setCount(Number(event.target.value))}>
            {[5,10,15,20].map((n) => <option key={n} value={n}>{n} Questions</option>)}
          </select>
        </label>
        {country ? <Link className="premium-cta" href={quizHref({ country }, count)}>Start country quiz <ArrowRight size={17} /></Link> : <p className="text-sm text-ink-400">Choose an available team to begin.</p>}
      </div>
    </details>
  )
}
