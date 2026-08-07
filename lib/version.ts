/**
 * 화면에 표시하는 앱 버전. 값은 next.config.mjs 가 package.json 에서 읽어
 * 빌드 시점에 심는다 — 진실의 출처는 package.json 하나뿐이다.
 * 규칙과 변경 내역은 CHANGELOG.md 를 본다.
 */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.0.0'
