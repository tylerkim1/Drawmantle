import type { Config } from 'tailwindcss'

/**
 * 토큰은 전부 globals.css 의 CSS 변수(:root / [data-theme="dark"])를 가리킨다.
 * 런타임 테마 토글이 클래스 재계산 없이 그대로 반영되도록 var() 를 직접 사용.
 */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    // radius 0 — 시안의 각진 형태를 강제한다. (원형 도트만 rounded-full 허용)
    borderRadius: { none: '0', DEFAULT: '0', full: '9999px' },
    extend: {
      colors: {
        board: 'var(--board)',
        card: 'var(--card)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        accent: 'var(--accent)',
        paper: 'var(--paper)',
        cold: 'var(--cold)',
        warm: 'var(--warm)',
        hot: 'var(--hot)',
        chip: 'var(--chip)',
        chipink: 'var(--chipink)',
        field: 'var(--field)',
        hl: 'var(--hl)',
      },
      // 2px 괘선을 기본값으로
      borderWidth: { DEFAULT: '2px', 0: '0', 1: '1px', 2: '2px', 3: '3px', 4: '4px' },
      fontFamily: {
        sans: ['Archivo', 'system-ui', '-apple-system', 'sans-serif'],
        exp: ['"Archivo Expanded"', 'Archivo', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        block: '10px 10px 0 var(--shadow)',
        'block-sm': '8px 8px 0 var(--shadow)',
        'block-xs': '5px 5px 0 var(--shadow)',
      },
      letterSpacing: { mega: '-4px', huge: '-3px' },
      keyframes: {
        'dm-spin': { to: { transform: 'rotate(360deg)' } },
        'dm-bob': {
          '0%,100%': { transform: 'translateY(0) rotate(-8deg)' },
          '50%': { transform: 'translateY(-10px) rotate(6deg)' },
        },
        'dm-pulse': { '0%,100%': { opacity: '.35' }, '50%': { opacity: '1' } },
        'dm-fill': { from: { width: '0' } },
        'dm-rise': { from: { opacity: '0', transform: 'translateY(10px)' }, to: { opacity: '1', transform: 'none' } },
        'dm-pop': { from: { opacity: '0', transform: 'scale(.94)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        'dm-spin': 'dm-spin 1.6s linear infinite',
        'dm-bob': 'dm-bob 1.4s ease-in-out infinite',
        'dm-pulse': 'dm-pulse 1s infinite',
        'dm-fill': 'dm-fill 2s ease-out',
        'dm-rise': 'dm-rise .28s ease-out both',
        'dm-pop': 'dm-pop .22s ease-out both',
      },
    },
  },
  plugins: [],
}

export default config
