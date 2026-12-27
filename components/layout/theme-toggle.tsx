'use client'

import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'

const subscribe = (fn: () => void) => {
  window.addEventListener('cricketiq-theme', fn)
  return () => window.removeEventListener('cricketiq-theme', fn)
}

export default function ThemeToggle() {
  const light = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.theme === 'light',
    () => false,
  )
  const label = light ? 'Switch to dark mode' : 'Switch to light mode'

  function toggleTheme() {
    const theme = light ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('cricketiq-theme', theme)
    } catch {
      /* Storage may be unavailable. */
    }
    window.dispatchEvent(new Event('cricketiq-theme'))
  }

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="cricket-nav-icon-button"
      onClick={toggleTheme}
    >
      {light ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
    </button>
  )
}
