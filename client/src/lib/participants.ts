// client/src/lib/participants.ts

import type { Participant, CoEvent } from '../types'

// 「番号 or プレイヤー名」の入力から参加者を探す。見つからなければ null。
export function findParticipant(participants: Participant[], input: string): Participant | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  const num = parseInt(trimmed, 10)
  if (!isNaN(num) && String(num) === trimmed) {
    return participants.find(p => p.participant_number === num) ?? null
  }
  return participants.find(p => p.player_name === trimmed) ?? null
}


// 偽CO判定：実際の役職と、COした役職が違う
export function isFakeCo(participants: Participant[], co: CoEvent): boolean {
  const p = participants.find(p => p.id === co.participant_id)
  return p != null && String(p.role_id) !== String(co.claimed_role_id)
}
