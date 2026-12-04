// client/src/lib/participants.ts

import type { Participant } from '../types'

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
