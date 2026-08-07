import { createRequire } from 'node:module'

const { version } = createRequire(import.meta.url)('./package.json')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 버전은 package.json 하나만 고치면 화면까지 따라오게 한다 —
  // 손으로 두 군데 적으면 반드시 어긋난다.
  env: { NEXT_PUBLIC_APP_VERSION: version },
}

export default nextConfig
