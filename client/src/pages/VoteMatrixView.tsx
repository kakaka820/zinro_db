import type { Participant, Vote } from '../types'

// ── 投票マトリクス（閲覧用）────────────────────────────────────────
// GameView.tsx から切り出したもの。紙面風表示（SheetView）でも使えるよう、
// compact（小さめセル）と tight（下の余白なし）を追加している。
type VoteMatrixProps = {
  participants:  Participant[]
  votes:         Vote[]
  label:         string | null
  showVoteOrder: boolean
  compact?:      boolean   // true: セルを小さくする（紙面風表示用）
}

export default function VoteMatrix({ participants, votes, label, showVoteOrder, compact }: VoteMatrixProps) {
  const sorted = [...participants].sort(
    (a, b) => (a.participant_number ?? 999) - (b.participant_number ?? 999)
  )

  const getNum = (id: number) =>
    participants.find(p => p.id === id)?.participant_number ?? '?'

  const getVotesReceived = (participantId: number) =>
    votes
      .filter(v => v.target_id === participantId)
      .sort((a, b) => {
        const ao = a.receive_order ?? 99999
        const bo = b.receive_order ?? 99999
        return ao !== bo ? ao - bo : (a.id ?? 0) - (b.id ?? 0)
      })

  const getVoteOrder = (participantId: number) =>
    votes.find(v => v.voter_id === participantId)?.vote_order ?? ''

  const maxReceived = Math.max(
    1,
    ...sorted.map(p => getVotesReceived(p.id).length)
  )

  // セルの大きさ（通常 32×26 / compact 22×18）
  const W  = compact ? 22 : 32
  const H  = compact ? 18 : 26
  const FS = compact ? 10 : 12

  const cell: React.CSSProperties = {
    border: '1px solid #bbb', width: W, height: H,
    textAlign: 'center', fontSize: FS, padding: 0,
  }
  const label2: React.CSSProperties = {
    ...cell, fontWeight: 'bold',
    borderTop: '2px solid #555', background: '#f5f5f5',
  }

  return (
    <div style={{ marginBottom: compact ? 0 : 20 }}>
      {label && (
        <div style={{ fontSize: compact ? 11 : 13, fontWeight: 'bold', marginBottom: 4 }}>
          {label}
        </div>
      )}
      <div style={{ overflowX: compact ? 'visible' : 'auto' }}>
        <table style={{ borderCollapse: 'collapse' }}>
          <tbody>
            {/* 上エリア：下詰めで受票者番号 */}
            {Array.from({ length: maxReceived }, (_, rowFromTop) => {
              const slotIndex = maxReceived - 1 - rowFromTop
              // ラベル行の直上が1人目、そこから数えて5人目・10人目…の位置に太線を入れる
              const thickTop: React.CSSProperties = (slotIndex + 1) % 5 === 0
                ? { borderTop: '3px solid #555' }
                : {}
              return (
                <tr key={`u${rowFromTop}`}>
                  {sorted.map(p => {
                    const received = getVotesReceived(p.id)
                    const vote = slotIndex < received.length
                      ? received[slotIndex] : null
                    return (
                      <td key={p.id} style={{
                        ...cell,
                        ...thickTop,
                        ...(vote?.is_discard ? { background: '#ddd' } : {}),
                      }}>
                        {vote ? getNum(vote.voter_id) : ''}
                      </td>
                    )
                  })}
                </tr>
              )
            })}

            {/* ラベル行：参加者番号 */}
            <tr>
              {sorted.map(p => (
                <td key={p.id} style={label2}>
                  {p.participant_number ?? '?'}
                </td>
              ))}
            </tr>

            {/* 最下行：vote_order（2日目以降は自然と空欄） */}
            {showVoteOrder && (
              <tr>
                {sorted.map(p => (
                  <td key={p.id} style={{ ...cell, color: '#666' }}>
                    {getVoteOrder(p.id)}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
