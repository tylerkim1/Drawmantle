'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

import { cx } from '@/lib/cx'

export type Theme = 'light' | 'dark'

export const THEME_KEY = 'drawmantle:theme'

/** <head> 에 인라인으로 넣어 첫 페인트 전에 data-theme 을 확정한다(FOUC 방지). */
export const themeBootScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})()`

const Ctx = createContext<{ theme: Theme; toggle: () => void }>({ theme: 'light', toggle: () => {} })

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light')

  useEffect(() => {
    const attr = document.documentElement.getAttribute('data-theme')
    setTheme(attr === 'dark' ? 'dark' : 'light')
  }, [])

  const toggle = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === 'light' ? 'dark' : 'light'
      document.documentElement.setAttribute('data-theme', next)
      try {
        localStorage.setItem(THEME_KEY, next)
      } catch {
        /* noop */
      }
      return next
    })
  }, [])

  return <Ctx.Provider value={{ theme, toggle }}>{children}</Ctx.Provider>
}

export function useTheme() {
  return useContext(Ctx)
}

/** 시안 헤더의 토글 — 사각 도트(라이트) / 원형 도트(다크) */
export function ThemeToggle({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { theme, toggle } = useTheme()
  const label = theme === 'light' ? '다크 모드' : '라이트 모드'

  return (
    <button
      type="button"
      onClick={toggle}
      data-noprint
      aria-label={`${label}로 전환`}
      title={label}
      className={cx(
        'flex flex-none items-center justify-center gap-2 border border-line bg-card font-bold text-ink transition active:translate-y-px',
        compact ? 'h-10 w-10' : 'px-4 py-[10px] text-[13px]',
        className,
      )}
    >
      <span
        aria-hidden
        className={cx('h-3 w-3 bg-ink transition-[border-radius]', theme === 'dark' && 'rounded-full')}
      />
      {!compact && label}
    </button>
  )
}
