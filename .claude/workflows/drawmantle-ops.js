export const meta = {
  name: 'drawmantle-ops',
  description: 'Drawmantle 운영 점검 — 프로덕션 프로브·콘텐츠 런웨이·(full) 로컬 회귀를 병렬로 돌리고 구조화된 체크를 모은다',
  phases: [
    { title: 'Probe', detail: '사이트 표면·채점 체인·정답 API·keep-warm' },
    { title: 'Content', detail: '회차 런웨이·설정 일관성' },
    { title: 'Regression', detail: 'full 모드에서만: typecheck·build' },
  ],
}

const PROD = 'https://drawmantle.vercel.app'
const SPACE = 'https://tylerkim129-drawmantle-sketchclip.hf.space'
const mode = args && args.mode === 'full' ? 'full' : 'quick'
const today = (args && args.date) || '(모르면 셸에서 오늘 날짜를 직접 확인할 것)'

const CHECKS = {
  type: 'object',
  required: ['checks'],
  properties: {
    checks: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name', 'status', 'detail'],
        properties: {
          name: { type: 'string', description: '검사 이름 (짧게)' },
          status: { type: 'string', enum: ['green', 'yellow', 'red'] },
          detail: { type: 'string', description: '무엇을 확인했고 결과가 어땠는지 한두 문장' },
          fix: { type: 'string', description: 'yellow/red 일 때 권장 조치 (파일 경로 포함)' },
        },
      },
    },
  },
}

const COMMON = `Drawmantle(그림으로 맞히는 하루 한 번 퍼즐) 운영 점검의 한 파트를 맡았다.
저장소는 현재 작업 디렉터리(c:/dev/Drawmantle), 프로덕션은 ${PROD}, 채점 Space 는 ${SPACE}, 오늘 날짜는 ${today}.
철칙:
- 상태를 쓰는 호출 금지. /api/score 와 /api/guess 프로브에는 playerId 를 절대 싣지 말 것
  (playerId 가 없으면 서버는 아무것도 기록하지 않는다). /api/nickname, /api/react, /api/rank 에는 POST 금지.
- 정답 단어(오늘·과거·미래 모두)를 반환 텍스트에 절대 포함하지 말 것. 회차 번호·개수·통계로만 말한다.
- 각 검사는 name/status/detail(+필요시 fix)로 반환. green=정상, yellow=주의, red=고장.
- 확인 못 한 것은 green 으로 두지 말고 yellow + 이유로 반환한다.`

const tasks = [
  {
    label: 'probe:site',
    phase: 'Probe',
    prompt: `${COMMON}

검사 대상: 사이트 표면.
1) GET ${PROD}/ 와 ${PROD}/archive 와 ${PROD}/rank — 상태코드 200 인지, 본문에 앱 마커(Drawmantle 또는 그맨틀)가 있는지, 응답 시간이 5초를 넘지 않는지.
2) lib/rounds.ts 의 날짜 규칙으로 오늘 회차 번호를 계산한 뒤 GET ${PROD}/api/leaderboard?round=<오늘 회차> — 200 + 리더보드 JSON 이면 green, 503 이면 Upstash 연결 문제로 red.`,
  },
  {
    label: 'probe:score-chain',
    phase: 'Probe',
    prompt: `${COMMON}

검사 대상: 채점 체인 (Vercel /api/score → HF Space → ZeroGPU).
1) GET ${SPACE}/ 로 Space 컨테이너 상태와 응답 시간을 기록한다.
2) lib/rounds.ts 에서 오늘 회차 번호를 계산한다.
3) POST ${PROD}/api/score 에 playerId 없이 최소 요청을 보낸다: round=오늘 회차, features 는 {strokes:1, points:10, ink:100, coverage:0.1, aspect:1, cx:0.5, cy:0.5}, image 는 검은 대각선 하나짜리 작은 PNG data URL(.github/workflows/keep-warm.yml 안의 샘플을 그대로 써도 된다). 콜드스타트 대비 타임아웃 180초.
   - 200 + score 숫자 → green (체인 전체 정상; score 숫자와 소요 시간을 detail 에 기록)
   - 429 → yellow (ZeroGPU 대기열 포화 — keep-warm 상태와 함께 볼 것)
   - 503 → red (응답의 reason 필드를 detail 에 그대로 실을 것)`,
  },
  {
    label: 'probe:guess-spoiler',
    phase: 'Probe',
    prompt: `${COMMON}

검사 대상: 정답 판정 API 와 스포일러 누출.
scripts/smoke.mjs 의 과거 회차 케이스를 참고해 ${PROD}/api/guess 에 playerId 없이 보낸다:
1) 과거 회차 정답 케이스 → {correct:true} 이어야 함.
2) 같은 회차 완전 오답 케이스 → {correct:false} 이고, 응답 본문(헤더 포함) 어디에도 정답 단어가 없어야 함 — 누출이면 red.
3) 오늘 회차에 완전 오답 하나 → 응답이 correct/near 불리언 외에 정답 힌트를 담지 않는지.
detail 에는 단어를 쓰지 말고 "#141 정답 케이스"처럼 회차 번호로만 말한다.`,
  },
  {
    label: 'probe:keep-warm',
    phase: 'Probe',
    prompt: `${COMMON}

검사 대상: keep-warm 워크플로우 (.github/workflows/keep-warm.yml — 10분마다 Space 를 깨워 GPU 경로를 데운다).
1) gh run list --workflow=keep-warm.yml --limit=10 으로 최근 실행을 확인한다 (gh 인증 불가면 그 사실을 yellow 로 보고).
2) 최근 10회 중 실패가 있으면 red, 마지막 실행이 40분보다 오래됐으면 yellow (GitHub 스케줄 지연 감안).
3) 가능하면 마지막 실행 로그에서 "gpu warm" 라인을 찾아 실제 채점까지 됐는지 확인한다 ("결과 없음"이 반복되면 yellow).`,
  },
  {
    label: 'content:runway',
    phase: 'Content',
    prompt: `${COMMON}

검사 대상: 콘텐츠 런웨이.
1) lib/rounds.ts 의 ANSWERS 와 날짜 규칙으로 오늘 회차 번호를 계산하고, 오늘 이후 며칠치가 남았는지 센다. 14일 미만 red, 30일 미만 yellow. (재셔플·순환 규칙이 있으면 그 규칙대로 판단하고 detail 에 규칙을 요약)
2) ANSWERS 항목마다 vision label 등 필수 필드가 빠짐없이 있는지, 중복 단어가 없는지.
3) lib/rank-words.ts 의 랭크 단어 풀도 동일하게: 풀 크기, 중복, 소진/재셔플 상태.
반환에 단어는 절대 쓰지 않는다 — 개수·회차 번호·남은 일수만.`,
  },
  {
    label: 'content:config',
    phase: 'Content',
    prompt: `${COMMON}

검사 대상: 설정 일관성과 저장소 위생.
1) .github/workflows/keep-warm.yml 의 SPACE URL 과 .env.example · DEPLOY.md 의 안내가 서로 어긋나지 않는지.
2) scripts/smoke.mjs 의 케이스 회차가 전부 오늘보다 과거인지 — 오늘/미래 회차의 정답이 스모크 파일에 있으면 스포일러 위험 red.
3) git fetch 후 로컬 main 이 origin/main 과 같은지(뒤처짐/앞섬), 작업 트리가 깨끗한지.
4) package.json 의 version 과 CHANGELOG.md 최신 항목이 일치하는지.`,
  },
]

if (mode === 'full') {
  tasks.push({
    label: 'reg:typecheck-build',
    phase: 'Regression',
    prompt: `${COMMON}

검사 대상: 로컬 회귀. npm run typecheck 를 돌리고, 통과하면 npm run build 까지 돌린다.
각각을 별도 검사 항목으로 반환하고, 실패 시 오류 메시지 핵심을 detail 에 요약한다.`,
  })
}

log(`${mode} 모드 — 프로브 4 · 콘텐츠 2${mode === 'full' ? ' · 회귀 1' : ''}, 전부 병렬(서로 의존 없음)`)

const results = await parallel(
  tasks.map((t) => () =>
    agent(t.prompt, { label: t.label, phase: t.phase, schema: CHECKS }).then((r) => ({
      part: t.label,
      checks: (r && r.checks) || [],
    })),
  ),
)

const parts = results.filter(Boolean)
const failedParts = tasks.map((t) => t.label).filter((l) => !parts.some((p) => p.part === l))

return {
  mode,
  prod: PROD,
  space: SPACE,
  failedParts,
  checks: parts.flatMap((p) => p.checks.map((c) => ({ part: p.part, ...c }))),
}
