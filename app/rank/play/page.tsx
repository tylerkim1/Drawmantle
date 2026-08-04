'use client'

import { NicknameGate } from '@/components/nickname-gate'
import { PlayInner } from '@/app/play/page'

/** 랭크 모드 — 힌트 없이, 일반 모드와 다른 단어로 겨룬다. */
export default function RankPlayPage() {
  return (
    <NicknameGate>
      <PlayInner mode="rank" />
    </NicknameGate>
  )
}
