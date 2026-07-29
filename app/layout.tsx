import type { Metadata, Viewport } from 'next'

import { ThemeProvider, themeBootScript } from '@/components/theme-provider'

import './globals.css'

export const metadata: Metadata = {
  title: '그맨틀 · Drawmantle',
  description: '단어 대신 그림으로 맞히는 하루 한 번 퍼즐',
  applicationName: 'Drawmantle',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* App Router 에서는 루트 레이아웃이 올바른 위치다 — 규칙이 Pages Router 기준이라 끈다. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800;900&family=Archivo+Expanded:wght@700;800;900&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
