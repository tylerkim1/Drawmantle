'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'

import { NicknameGate } from '@/components/nickname-gate'
import { PlayInner } from '@/app/play/page'

/**
 * 랭크 모드 — 힌트 없이(20회 뒤 글자 수만), 일반 모드와 다른 단어로 겨룬다.
 * ?round=N 으로 지난 회차를 열면 **연습**이다 — 신원을 보내지 않으므로
 * 레이팅에는 아무 영향이 없다.
 */
function RankPlayWithRound() {
  const params = useSearchParams()
  const requested = Number(params.get('round'))
  return <PlayInner mode="rank" round={Number.isFinite(requested) ? requested : undefined} />
}

export default function RankPlayPage() {
  return (
    <NicknameGate>
      <Suspense fallback={<div className="min-h-[100dvh] bg-board" />}>
        <RankPlayWithRound />
      </Suspense>
    </NicknameGate>
  )
}
