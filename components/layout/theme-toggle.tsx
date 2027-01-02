'use client'

import { useSyncExternalStore } from 'react'
import { Moon, Sun, Monitor } from 'lucide-react'
import { themes } from '@/lib/experience'

const subscribe = (fn: () => void) => {
  window.addEventListener('cricketiq-theme', fn)
  return () => window.removeEventListener('cricketiq-theme', fn)
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme || 'dark', () => 'dark')
  const next = themes[(themes.indexOf(theme as typeof themes[number]) + 1) % themes.length]
  const label = 'Switch to ' + (next === 'amoled' ? 'AMOLED' : next) + ' mode'
  function toggleTheme() {
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('cricketiq-theme', next) } catch { /* Storage may be unavailable. */ }
    window.dispatchEvent(new Event('cricketiq-theme'))
  }
  const Icon = theme === 'light' ? Moon : theme === 'amoled' ? Monitor : Sun
  return <button type="button" aria-label={label} title={label} className="cricket-nav-icon-button" onClick={toggleTheme}><Icon size={18} aria-hidden="true"/></button>
}
