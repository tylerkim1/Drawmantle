---
description: Drawmantle 운영 점검 하네스 — 프로덕션·채점 체인·콘텐츠 런웨이를 병렬 점검하고 신호등 보고서를 만든다
argument-hint: [quick|full] — 기본 quick, full 은 로컬 typecheck·build 회귀 포함
disable-model-invocation: true
---

Drawmantle 운영 점검을 실행한다. 이 명령의 호출이 곧 멀티에이전트 워크플로우에 대한 명시적
opt-in 이다. 순서대로:

1. **모드 결정**: $ARGUMENTS 에 "full" 이 있으면 full, 아니면 quick.

2. **설계 공개**: 실행 직전에 하네스 구성을 4–6줄로 보여준다 — 어떤 프로브가 도는지
   (사이트 표면 / 채점 체인 Vercel→Space→ZeroGPU / 정답 API·스포일러 누출 / keep-warm /
   콘텐츠 런웨이 / 설정 일관성, full 이면 +로컬 회귀), 왜 전부 병렬인지(서로 의존 없음),
   에이전트 수.

3. **실행**: Workflow 도구를 scriptPath `c:/dev/Drawmantle/.claude/workflows/drawmantle-ops.js`,
   args `{ "mode": "<모드>", "date": "<오늘 날짜 YYYY-MM-DD>" }` 로 호출한다.
   날짜는 환경 컨텍스트의 오늘 날짜를 쓴다.

4. **신호등 보고**: 반환된 checks 를 프로덕션 / 콘텐츠 / 회귀로 묶어 🟢🟡🔴 보드로 정리한다.
   - 🔴/🟡 항목마다 원인 한 줄 + 권장 조치 한 줄 (fix 필드 활용, 파일 경로까지)
   - failedParts 가 있으면 그 파트는 "점검 실패(결과 없음)"로 명시한다 — 조용히 빼먹지 않는다.
   - 마지막에 하네스가 한 일을 한 줄로: 파트별 검사 수와 걸러진 것
     (예: "프로브 4개 + 콘텐츠 2개가 검사 13건 수행, 🟡 2건").
   - **정답 단어는 오늘·과거·미래 어느 것도 보고서에 쓰지 않는다.** 회차 번호·개수로만 말한다.

5. **후속**: 🔴 가 있으면 어디를 고치면 되는지 짚어주되, 수리는 사용자가 시키기 전에는
   하지 않는다.

참고: 모든 프로브는 쓰기 없음이 원칙이다 — /api/score·/api/guess 프로브는 playerId 를 싣지
않으므로 프로덕션 리더보드·레이팅에 아무 흔적도 남기지 않는다.
