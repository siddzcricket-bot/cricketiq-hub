'use client'

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { ADS_ENABLED } from '@/features/ads/config'

type Choice = 'loading' | 'unset' | 'allow' | 'decline'
const storageKey = 'cricketiq-advertising-choice-v1'
const changeEvent = 'cricketiq-advertising-choice-change'
let fallback: Choice = 'unset'
let sessionOverride = false

function readChoice(): Choice {
  if (sessionOverride) return fallback
  try {
    const saved = localStorage.getItem(storageKey)
    return saved === 'allow' || saved === 'decline' ? saved : fallback
  } catch {
    return fallback
  }
}

function subscribe(notify: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) {
      fallback = 'unset'
      sessionOverride = false
      notify()
    }
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(changeEvent, notify)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(changeEvent, notify)
  }
}

export function useAdvertisingChoice() {
  return useSyncExternalStore(subscribe, readChoice, (): Choice => 'loading')
}

function saveChoice(choice: 'allow' | 'decline') {
  fallback = choice
  try {
    localStorage.setItem(storageKey, choice)
    sessionOverride = false
  } catch {
    sessionOverride = true
    // A browser may block persistence. Keep the choice for this page session.
  }
  window.dispatchEvent(new Event(changeEvent))
}

export function AdvertisingPreferences({ compact = false }: { compact?: boolean }) {
  const choice = useAdvertisingChoice()
  if (!ADS_ENABLED || choice === 'loading' || (compact && choice !== 'unset')) return null

  return (
    <section
      id={compact ? undefined : 'advertising-preferences'}
      aria-label="Advertising preferences"
      className={
        compact
          ? 'rounded-lg border border-navy-700 bg-navy-900 p-3 sm:flex sm:items-center sm:justify-between sm:gap-4'
          : 'rounded-xl border border-navy-700 bg-navy-900 p-4'
      }
    >
      <div>
        <p className="font-semibold">
          {compact ? 'Cookies and advertising' : 'Advertising preferences'}
        </p>
        <p className="mt-1 text-sm text-ink-400">
          Optional ads from Adsterra help support CricketIQ. The provider may use cookies and device
          information for advertising and measurement. You can change this choice at any time.
          {compact && (
            <>
              {' '}
              <Link href="/privacy-policy#advertising-preferences" className="text-blue-400">
                Privacy settings
              </Link>
            </>
          )}
        </p>
        {!compact && (
          <p className="mt-2 text-sm" role="status">
            Current choice:{' '}
            {choice === 'allow'
              ? 'Allowed'
              : choice === 'decline'
                ? 'Declined'
                : 'Regional default'}
          </p>
        )}
      </div>
      <div
        className={
          compact ? 'mt-3 flex shrink-0 flex-wrap gap-2 sm:mt-0' : 'mt-3 flex flex-wrap gap-2'
        }
      >
        <button
          type="button"
          onClick={() => saveChoice('allow')}
          aria-pressed={choice === 'allow'}
          className="rounded-md border border-navy-700 px-4 py-2 text-sm font-semibold transition hover:border-blue-500 hover:bg-navy-800 aria-pressed:border-blue-500"
        >
          {compact ? 'Accept optional' : 'Allow ads'}
        </button>
        <button
          type="button"
          onClick={() => saveChoice('decline')}
          aria-pressed={choice === 'decline'}
          className="rounded-md border border-navy-700 px-4 py-2 text-sm font-semibold transition hover:border-blue-500 hover:bg-navy-800 aria-pressed:border-blue-500"
        >
          {compact ? 'Reject optional' : 'Decline ads'}
        </button>
      </div>
    </section>
  )
}
