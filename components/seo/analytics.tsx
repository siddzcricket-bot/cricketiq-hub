'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { privatePrefixes } from '@/features/seo/catalog'

const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? ''
const enabled = /^G-[A-Z0-9]+$/.test(id)
const key = 'cricketiq-analytics-consent'
const event = 'cricketiq-analytics-change'
function read() {
  try {
    return localStorage.getItem(key) === 'yes'
  } catch {
    return false
  }
}
function subscribe(fn: () => void) {
  window.addEventListener(event, fn)
  window.addEventListener('storage', fn)
  return () => {
    window.removeEventListener(event, fn)
    window.removeEventListener('storage', fn)
  }
}
function useChoice() {
  return useSyncExternalStore(subscribe, read, () => false)
}
function setChoice(value: boolean) {
  try {
    localStorage.setItem(key, value ? 'yes' : 'no')
  } catch {}
  window.dispatchEvent(new Event(event))
}
type AnalyticsWindow = Window & {
  dataLayer?: unknown[]
  gtag?: (...args: unknown[]) => void
  [key: string]: unknown
}

// Analytics is optional and never sends private routes, URL query strings or user IDs.
export function AnalyticsLoader() {
  const allowed = useChoice()
  const path = usePathname()
  useEffect(() => {
    if (!enabled) return
    const w = window as unknown as AnalyticsWindow
    const privateRoute = privatePrefixes.some(
      (prefix) => path === prefix || path.startsWith(prefix + '/'),
    )
    const active =
      allowed &&
      !privateRoute &&
      !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
    w['ga-disable-' + id] = !active
    if (!active) return
    if (!w.gtag) {
      w.dataLayer = w.dataLayer || []
      w.gtag = function () {
        // Google's documented gtag queue expects an arguments object.
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer!.push(arguments)
      }
      w.gtag('js', new Date())
      w.gtag('config', id, {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      })
      const script = document.createElement('script')
      script.async = true
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id)
      document.head.append(script)
    }
    w.gtag('event', 'page_view', {
      page_location: window.location.origin + path,
      page_referrer: '',
      page_title: document.title,
    })
  }, [allowed, path])
  return null
}
export function AnalyticsPreferences() {
  const allowed = useChoice()
  if (!enabled) return null
  return (
    <section
      id="analytics-preferences"
      className="mt-5 space-y-2 rounded-xl border border-navy-700 p-4"
    >
      <h2 className="font-semibold">Optional Google Analytics</h2>
      <p className="text-sm text-ink-400">
        Help us understand public page visits. No account information is intentionally shared.
        Currently {allowed ? 'allowed' : 'disabled'}.
      </p>
      <button
        type="button"
        className="rounded-md border border-blue-500 px-4 py-2"
        onClick={() => setChoice(!allowed)}
      >
        {allowed ? 'Disable analytics' : 'Allow analytics'}
      </button>
    </section>
  )
}
