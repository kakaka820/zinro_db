import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../api'
import type { Player, PlayerGame } from '../types'

// プレイヤーからの逆引き：そのプレイヤーが参加した村の一覧
const resultLabel = (r: string | null) =>
  r === 'village_win' ? '村勝利'
  : r === 'wolf_win'  ? '人狼勝利'
  : r === 'other'     ? 'その他' : '—'

export default function PlayerGames() {
  const { id } = useParams<{ id: string }>()
  const [player,  setPlayer]  = useState<Player | null>(null)
  const [games,   setGames]   = useState<PlayerGame[] | null>(null)  // null = 読み込み中
  const [error,   setError]   = useState('')

  useEffect(() => {
    setGames(null); setError('')
    api.get<Player[]>('/players')
      .then(ps => setPlayer(ps.find(p => String(p.id) === String(id)) ?? null))
      .catch(() => setPlayer(null))
    api.get<PlayerGame[]>(`/players/${id}/games`)
      .then(setGames)
      .catch(e => setError((e as Error).message))
  }, [id])

  return (
    <div>
      <p style={{ margin: '0 0 8px' }}><Link to="/players">← プレイヤー一覧</Link></p>
      <h1 style={{ marginTop: 0 }}>
        {player ? player.name : `プレイヤー #${id}`} の参加村
        {games && <span style={{ fontSize: 14, color: '#666', marginLeft: 12 }}>{games.length} 試合</span>}
      </h1>

      {error && <p style={{ color: '#c00' }}>読み込みに失敗しました：{error}</p>}
      {!error && games === null && <p style={{ color: '#999' }}>読み込み中…</p>}
      {games && games.length === 0 && <p style={{ color: '#999' }}>参加した試合がありません</p>}

      {games && games.length > 0 && (
        <table>
          <thead>
            <tr><th>試合</th><th>日付</th><th>結果</th><th>シリーズ</th><th>番号</th><th>役職</th><th>メモ</th></tr>
          </thead>
          <tbody>
            {games.map(g => (
              <tr key={g.id}>
                <td><Link to={`/games/${g.id}/view`}>#{g.id}</Link></td>
                <td>{g.played_at?.slice(0, 10) ?? '—'}</td>
                <td>{resultLabel(g.result)}</td>
                <td>{g.series ?? '—'}</td>
                <td>{g.participant_number ?? '—'}</td>
                <td>{g.role_name ?? '—'}</td>
                <td>{g.notes ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
