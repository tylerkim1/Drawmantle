# Drawmantle — 디자인 인계 브리프

> 이 문서 + 각 화면 스크린샷(라이트/다크)을 디자인 Claude에게 주면 맥락을 바로 잡습니다.
> 시각 시안이 나오면 **개발 반영·배포는 Claude Code(코드베이스)에서** 진행합니다.

## 한 줄 소개
**그맨틀(Drawmantle)** — 하루 한 번, 제시어를 **그림으로** 그려 맞히는 퍼즐 게임. 그림을
제출하면 AI(SketchCLIP)가 정답 단어와의 **유사도 점수(1~100)** 를 매기고, 리더보드에서
다른 참여자와 겨룬다. 워들(Wordle)의 "하루 한 판 + 공유" 감성을 그림으로 옮긴 것.

## 기술 스택 (시안 전달 형식)
- **Next.js(App Router) + React + Tailwind CSS.** 색은 전부 CSS 변수 토큰을 가리킴.
- 시안을 돌려줄 때 가장 좋은 형식: **자체 완결형 HTML 1개**(아래 토큰/폰트 그대로 사용) 또는
  **컴포넌트 단위 마크업**. 그대로 Tailwind 클래스로 옮겨 붙일 수 있으면 최고.

## 디자인 언어 (지켜야 할 정체성)
- **네오브루탈리즘**: 각진 형태(**border-radius: 0**, 원형 도트만 예외), **2px 검은 테두리**,
  **블록 그림자**(`10px 10px 0` 오프셋, 흐림 없음).
- **폰트**: 본문 `Archivo`, 큰 숫자/제목 `Archivo Expanded`(굵게 800~900).
- **톤**: 종이/크림 배경에 강렬한 빨강 포인트. 손그림 느낌(점 모눈 배경 `dot-grid`).
- **페이지별 색 정체성**(최근 도입): **홈=크림 / 그리기=파랑(cold) / 리더보드=빨강(hot)** 헤더.

## 색 토큰 (light / dark) — `app/globals.css`
| 토큰 | light | dark | 용도 |
|---|---|---|---|
| `--board` | `#e9e7e2` | `#100f0e` | 바깥 배경 |
| `--card` | `#f7f6f3` | `#1c1b19` | 카드/패널 |
| `--paper` | `#ffffff` | `#141311` | 캔버스/타일 |
| `--ink` | `#161514` | `#f2efe9` | 본문/테두리 |
| `--muted` | `#7c7770` | `#948f87` | 보조 텍스트 |
| `--line` | `#161514` | `#3a3833` | 테두리선 |
| `--accent`/`--hot` | `#ec3013` | `#ff5334` | 포인트/빨강 |
| `--warm` | `#c8860a` | `#e5a836` | 중간 점수색 |
| `--cold` | `#2f6f8f` | `#5fb2d6` | 낮은 점수색/그리기 헤더 |
| `--hl` | 빨강 10% | 빨강 14% | 강조 배경 |

폰트/모양 세부는 `tailwind.config.ts`(radius 0, borderWidth 2px 기본, boxShadow `block`,
letterSpacing `mega/huge`, 애니메이션 `dm-*`)에 있음.

## 화면 구성
1. **홈 `/`** ([app/page.tsx](app/page.tsx)) — 랜딩 히어로. 거대한 `#회차`, 한 줄 소개, "오늘의 그림 그리기"
   CTA, (플레이했으면) 내 최고점 요약. 데스크톱은 우측에 비밀 그림 영역.
2. **그리기 `/play`** ([app/play/page.tsx](app/play/page.tsx)) — 파랑 헤더. 캔버스 + 도구(펜/지우개/굵기/실행취소/지우기)
   + 우측(모바일은 전환) 패널(제출 중/피드백/단어 맞히기). 진입 시 **닉네임 게이트**(중복 허용,
   홈의 "닉네임 바꾸기"로 재설정 가능).
3. **리더보드/결과 `/result`** ([app/result/page.tsx](app/result/page.tsx)) — 빨강 헤더. 정답은 **맞힌 뒤에만 공개**.
   모바일: TOP3 시상대 + 리스트 / 데스크톱: 5열 그림 갤러리. **맞히기 전 남의 그림은 "?" placeholder,
   맞힌 뒤 진짜 그림 공개.** 하단에 스포일러 없는 공유 카드.
4. **지난 회차 `/archive`** ([app/archive/page.tsx](app/archive/page.tsx)) — 내가 플레이한 회차 목록 = **내 그림 갤러리**
   (그림 썸네일 + 점수 + 맞힘 여부).

## 컴포넌트 인벤토리
- 공통: [components/ui.tsx](components/ui.tsx) — `Shell`(중앙 패널), `Btn`/`BtnLink`(4 variant), `TopBar`,
  `StatChip`, `SectionLabel`, `SketchTile`, `HiddenSketch`(?, 미공개 그림), `Logo`.
- 리더보드 타일: [components/leaderboard.tsx](components/leaderboard.tsx) — `PodiumRow`/`ListRow`/`GridTile`.
- 그리기 패널: [components/play-panels.tsx](components/play-panels.tsx) — Loading/Feedback/Guess/DrawSide/AlreadyPlayed/EmptyCanvas.
- 그 외: [components/gauge-bar.tsx](components/gauge-bar.tsx)(0~100 게이지), [components/share-card.tsx](components/share-card.tsx)(공유 이미지),
  [components/theme-provider.tsx](components/theme-provider.tsx)(☀️/🌙 토글), [components/nickname-gate.tsx](components/nickname-gate.tsx).
- 원본 시안: **[Drawmantle.dc.html](Drawmantle.dc.html)** — 전체 화면이 담긴 자체 완결형 HTML(디자인 참고에 최적).

## 최근 확정한 UI 결정 (유지할 것)
- **점수는 숫자로만.** 예전의 "차갑다/미지근/뜨겁다" 온도 라벨·아이콘은 **전부 제거**. 숫자 색만
  점수 구간을 따름(cold/warm/hot 색).
- **페이지별 헤더 색**: 홈 크림 / 그리기 파랑 / 리더보드 빨강.
- **다크 모드는 당분간 비활성** — 토글을 전부 제거하고 라이트 고정. (다크 토큰은
  globals.css 에 남아 있어 되살리기 쉬움. 새 시안은 라이트 기준으로 제안하면 됨.)
- 정답 유출 금지: 리더보드에서 **남의 진짜 그림은 내가 맞힌 뒤에만** 보이고, 그 전엔 "?".
- 리더보드 각 항목에 **최고점 그림이 몇 번째 시도였는지** 회색 소자로 표시.

## 바꿔도 되는 것 / 물어볼 것
- 레이아웃·간격·타이포 위계·모션·헤더 스타일·리더보드 타일 디자인 등 **비주얼은 자유롭게 제안** 환영.
- 단, **디자인 언어(각진 형태·2px 테두리·블록 그림자·Archivo·토큰 색)** 와 **정답 유출 방지 규칙**은
  유지. 현재는 라이트 단일 테마 — 다크는 나중에 되살릴 수 있으니 색 제안 시 참고만.

## 인계 방법 (요약)
1. claude.ai(디자인)에 이 `DESIGN.md` 붙여넣기 + `Drawmantle.dc.html` 첨부 + **각 화면 스크린샷(라이트/다크)**.
2. "이 디자인 언어를 유지하면서 X를 개선한 시안을 아티팩트로" 식으로 요청.
3. 나온 시안을 Claude Code로 가져오면 실제 앱에 반영·배포.
