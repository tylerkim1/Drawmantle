# 그맨틀 · Drawmantle

`Drawmantle.dc.html` UI 시안 보드를 실제 동작하는 웹앱으로 옮긴 것.
단어 대신 **그림**으로 맞히는 하루 한 번 퍼즐.

```bash
npm install
npm run setup:model # Python 환경 + 약 315MB SketchCLIP 모델 준비
npm run dev        # http://localhost:3000
```

**스택** — Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 3.4 · SketchCLIP ViT-B/16
Node 20.9 이상과 Python 3.9 이상에서 동작한다.

---

## 라우트

| 경로 | 화면 | 시안 |
|---|---|---|
| `/` | 랜딩 — 오늘 회차, 진행 상황 요약 | 01 · D·1 |
| `/play` | 드로잉 → 로딩 → 피드백 → 단어 맞히기 | 02 · 03 · 4b · 05 · 8b · 8c · D·2 · D·3 |
| `/result` | 정답 공개 + 리더보드 + 공유 카드 | 6a · 07 · D·4 |
| `/archive` | 지난 회차 | 8a |

`/result?round=141` 처럼 회차를 지정할 수 있다. 과거 회차는 바로 공개되고,
**오늘 회차는 단어를 맞히기 전까지 정답이 잠긴다.**

## 확정한 시안

- **피드백은 4b (가로 게이지 바)** — 0 → 100 구간에 직전 점수와 현재 점수 마커를 세운다.
- **리더보드는 6a (시상대 + 리스트)** — 모바일은 TOP 3 카드 + 4위부터 리스트,
  데스크톱은 F섹션 D·4 의 5열 갤러리로 전환된다.
- **유사도는 어디서든 점수 숫자로만** 표기한다(온도 라벨/아이콘은 제거됨). 숫자 색은
  점수 구간을 따르며, 색 임계값은 [lib/band.ts](lib/band.ts) 한 곳에만 있다.

## 디자인 토큰

시안 `:root` 의 CSS 변수를 [app/globals.css](app/globals.css) 에 그대로 옮기고,
[tailwind.config.ts](tailwind.config.ts) 의 색상이 전부 그 변수를 가리킨다.
덕분에 `data-theme` 만 바꾸면 런타임에 테마가 갈린다.

- `border` 기본값 = **2px**, `rounded` 기본값 = **0**
- 폰트 Archivo / Archivo Expanded (`font-sans` / `font-exp`)
- 블록 그림자 `shadow-block` = `10px 10px 0 var(--shadow)`
- 테마는 localStorage 에 저장하고, `<head>` 인라인 스크립트가 첫 페인트 전에
  `data-theme` 을 확정해 깜빡임을 막는다.

## 드로잉 캔버스

[components/draw-canvas.tsx](components/draw-canvas.tsx) — 시안 `initCanvas()` 구조를 따르되 두 가지를 바꿨다.

1. **마우스/터치 리스너 → Pointer Events 통합.** 포인터 캡처와 병합 이벤트
   (`getCoalescedEvents`)를 써서 빠르게 그어도 선이 각지지 않는다. 스타일러스도 그대로 동작.
2. **지우개는 배경색 덧칠 대신 `destination-out`.** 캔버스가 투명하게 유지돼
   아래 깔린 모눈이 그대로 보이고, 지운 자리에 배경색 얼룩이 남지 않는다.

내부 좌표계는 항상 760×760 고정이라 표시 영역도 정사각으로 잡는다(선 왜곡 방지).
획 배열은 부모가 ref 로 소유하므로 피드백·단어 입력 화면을 오가도 그림이 유지된다.

## 유사도 API

### `POST /api/score`

```jsonc
// 요청 — image는 흰 배경/검은 선으로 정규화한 224px PNG data URL
{ "round": 142, "attempt": 3,
  "features": { "strokes": 7, "points": 340, "ink": 2400,
                "coverage": 0.45, "aspect": 1.0, "cx": 0.5, "cy": 0.5 },
  "image": "data:image/png;base64,..." }

// 응답
{ "score": 92, "confidence": 0.81, "similarity": 0.29,
  "relativeLogit": 4.3, "modelRank": 1, "candidateCount": 20,
  "abstraction": [0.01, 0.13, 0.86], "rank": 4, "total": 214 }
```

서버는 ECCV 2024의 [`Hmrishav/SketchCLIP`](https://huggingface.co/Hmrishav/SketchCLIP)을
사용한다. CLIP ViT-B/16에 QuickDraw · TU-Berlin · edge-map으로 학습한 deep visual/text
prompt, 이미지 조건부 meta prompt, 손그림 추상도 codebook이 들어간 open-vocabulary 모델이다.
따라서 `lib/rounds.ts`에 영어 라벨을 추가하면 고정된 QuickDraw 345개 밖의 단어도 비교할 수 있다.

Next.js는 [lib/vision-score.ts](lib/vision-score.ts)에서 persistent Python worker를 최초 요청 때
한 번 띄우고 계속 재사용한다. worker 구현은 [scripts/sketchclip_worker.py](scripts/sketchclip_worker.py)에
있다. 그림의 빈 여백을 자동으로 잘라 중앙 정렬한 뒤 전체 정답 후보와 코사인 유사도를 계산한다.
`confidence`는 후보군 softmax 확률, `similarity`는 원본 코사인 유사도,
`relativeLogit`은 정답과 평균 오답의 logit 차이다. 화면 점수는 단어 수가 늘어도 기준이
흔들리지 않도록 `relativeLogit`을 1~99로 변환한다.

`npm run setup:model`은 격리된 `.venv-sketchclip`을 만들고 모델을 `.models`에 받는다.
공식 CLIP ViT-B/16은 새 단어용 token embedding을 추출할 때만 임시로 사용하고 삭제하므로,
설정 완료 후 남는 모델 파일은 약 315MB다. 모델과 가상환경은 Git에 포함되지 않는다.
빈 캔버스는 `422`, 모델 설정 누락이나 잘못된 이미지는 `503`이다.

### `POST /api/guess`

```jsonc
{ "round": 142, "word": "고양이" }   →   { "correct": true,  "near": false }
{ "round": 142, "word": "호랑이" }   →   { "correct": false, "near": true  }
```

띄어쓰기는 무시한다. **오답 응답에 정답을 절대 싣지 않는다** — "결이 비슷한지" 여부만 준다.

### 모델·데이터를 확장할 때

- 유사도 모델·프롬프트·점수 보정 → [lib/vision-score.ts](lib/vision-score.ts)
- 정답별 영어 vision label → [lib/rounds.ts](lib/rounds.ts)의 `ANSWERS`
- 리더보드 → [lib/leaderboard.ts](lib/leaderboard.ts). 지금은 회차를 시드로 쓰는 결정론적 PRNG 로
  213명을 만들고 거기에 내 기록을 끼워 넣는다. `FIXED_TOP` 이 시안의 상위 구간
  (96/93/89/84/80/77/73…)을 고정해서 **68점 = 214명 중 8등**이 그대로 재현된다.
  상위 분포를 바꾸고 싶으면 이 배열만 손대면 된다.
- 정답 단어 → [lib/rounds.ts](lib/rounds.ts) 의 `ANSWERS`. 2026-07-29 = #142(고양이) 기준으로
  하루에 한 회차씩 뒤로 간다.

## 상태 저장

서버가 없으므로 진행 상황은 전부 localStorage (`drawmantle:v1:*`).
시도 횟수 · 최고 점수 · 시도 이력 · 최고점 그림 썸네일 · 정답 여부를 회차별로 담는다.
리더보드와 아카이브에 뜨는 "내 그림"은 실제로 그린 캔버스다.

## 검증

```bash
npm run typecheck
npm run build

npm run dev                                  # 다른 터미널
npm run smoke                                # 정답 판정 API 응답 확인
BASE=http://localhost:3000 npm run verify    # 설치된 Chrome 으로 전체 플레이 흐름
SHOTS=1 npm run verify                       # .verify/ 에 스크린샷까지
```

[scripts/verify.mjs](scripts/verify.mjs) 는 `playwright-core` 로 **설치된 Chrome** 을 띄운다
(브라우저를 따로 내려받지 않는다). 실제로 캔버스에 선을 긋고 되돌리기·지우개의
픽셀 변화를 재고, 제출 → 게이지 피드백 → 오답 → 정답 → 리더보드 → 아카이브까지 태운 뒤
390px / 1440px 양쪽에서 가로 오버플로와 콘솔 에러가 없는지 확인한다. (28개 검사)

## 알아둘 것

- **공유 카드는 터치 기기에서만 공유 시트를 띄운다.** 데스크톱 Chrome 은 `canShare` 가
  `true` 를 돌려주고도 공유 대상이 없으면 30초쯤 매달린 뒤 실패해서, 그동안 버튼이
  먹통이 된다. 데스크톱은 곧장 PNG 다운로드로 간다.
- 리더보드는 처음에 60개만 그리고 "더 보기"로 늘린다(내 순위는 항상 포함). 214행을
  한 번에 그리지 않기 위한 것.
- Archivo 에는 한글 글리프가 없어 한글은 시스템 폰트로 떨어진다 — 시안 보드도 마찬가지다.

## 페이지 구조

페이지 4개(홈 `/` · 그리기 `/play` · 결과 `/result` · 지난 회차 `/archive`)의 이동 관계는
[구조도.png](구조도.png) 참고. **원본은 [Sitemap.dc.html](Sitemap.dc.html)(디자인 시안)** —
내비게이션(버튼 → 목적지)이 바뀌면 Sitemap.dc.html 을 고친 뒤
`node scripts/render-page-map.mjs` 로 구조도.png 를 다시 그린다(설치된 Chrome 사용).
구조도의 전역 규칙(모든 화면의 로고·닫기 → 홈)도 앞으로의 내비게이션 기준이다.
