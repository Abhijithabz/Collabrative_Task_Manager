import { useEffect, useState } from 'react'
import ThemeContext from './theme-context'
const THEME_KEY = 'taskflow-theme'

function getInitialTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY)
  if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') return savedTheme
  return 'system'
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getInitialTheme)

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const isDark = theme === 'dark' || (theme === 'system' && mediaQuery?.matches)
      document.documentElement.classList.toggle('dark', Boolean(isDark))
    }

    applyTheme()
    localStorage.setItem(THEME_KEY, theme)
    if (theme !== 'system' || !mediaQuery) return undefined
    mediaQuery.addEventListener?.('change', applyTheme)
    return () => mediaQuery.removeEventListener?.('change', applyTheme)
  }, [theme])

  const resolvedTheme = theme === 'system' ? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme
  const value = { theme, resolvedTheme, setTheme, toggleTheme: () => setTheme((current) => current === 'dark' ? 'light' : 'dark') }
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
