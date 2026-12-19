import { useEffect, useState } from 'react'

export type ThemeMode = 'light' | 'dark'

const KEY = 'saig.theme'
const HUB_KEY = 'hub-theme'

export function readTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(KEY) || localStorage.getItem(HUB_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {}
  return 'light'
}

export function applyTheme(mode: ThemeMode): ThemeMode {
  const next: ThemeMode = mode === 'dark' ? 'dark' : 'light'
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = next
    document.documentElement.style.colorScheme = next
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', next === 'dark' ? '#0B0C0E' : '#F7F8FA')
  }
  return next
}

export function useTheme(): [ThemeMode, () => void] {
  const [theme, setTheme] = useState<ThemeMode>(() => applyTheme(readTheme()))

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY || e.key === HUB_KEY) {
        setTheme(applyTheme(readTheme()))
      }
    }
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<ThemeMode>).detail
      if (detail === 'dark' || detail === 'light') setTheme(applyTheme(detail))
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('saig-theme-change', onCustom)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('saig-theme-change', onCustom)
    }
  }, [])

  const toggle = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    try {
      localStorage.setItem(KEY, next)
      localStorage.setItem(HUB_KEY, next)
    } catch {}
    setTheme(next)
    window.dispatchEvent(new CustomEvent('saig-theme-change', { detail: next }))
  }

  return [theme, toggle]
}
