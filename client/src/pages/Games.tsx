import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import type { Game } from '../types'  
import { resultLabel } from '../lib/labels'


export default function Games() {
  const [games, setGames]   = useState<Game[]>([])
  const [date, setDate]     = useState('')
  const [result, setResult] = useState('')
  const [notes, setNotes]   = useState('')
  const [series, setSeries] = useState('')

  // シリーズでの絞り込み：'' = すべて / NO_SERIES = シリーズ未設定 / それ以外 = そのシリーズ名
  const NO_SERIES = '__none__'
  const [seriesFilter, setSeriesFilter] = useState('')

  const [deleteMode, setDeleteMode] = useState(false)
  const [selected, setSelected]     = useState<Set<number>>(new Set())

  const [editingId, setEditingId] = useState<number | null>(null)
  const [editDate,   setEditDate]   = useState('')
  const [editResult, setEditResult] = useState('')
  const [editNotes,  setEditNotes]  = useState('')
  const [editSeries, setEditSeries] = useState('')

  const load = () => api.get('/games').then(setGames)
  useEffect(() => { load() }, [])

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    await api.post('/games', { played_at: date, result: result || null, notes: notes || null, series: series || null })
    setDate(''); setResult(''); setNotes(''); setSeries('')
    load()
  }

  const startEdit = (g: Game) => {
    setEditingId(g.id)
    setEditDate(g.played_at?.slice(0, 10) ?? '')
    setEditResult(g.result ?? '')
    setEditNotes(g.notes ?? '')
    setEditSeries(g.series ?? '')
  }

  const saveEdit = async (id: number) => {
    await api.put(`/games/${id}`, {
      played_at: editDate || null,
      result:    editResult || null,
      notes:     editNotes || null,
      series:    editSeries || null,
    })
    setEditingId(null)
    load()
  }

  const toggleDeleteMode = () => {
    setDeleteMode(m => !m)
    setSelected(new Set())
  }
  const toggleSelect = (id: number) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }
  const execDelete = async () => {
    if (selected.size === 0) return
    if (!window.confirm(`${selected.size} 件の試合を削除しますか？\n（関連する投票・吊り・噛みのデータもすべて消えます）`)) return
    await api.del('/games', { ids: [...selected] })
    setDeleteMode(false)
    setSelected(new Set())
    load()
  }

  // 既存のシリーズ名（入力時の候補と、絞り込みの選択肢に使う）
  const seriesOptions = [...new Set(games.map(g => g.series).filter((x): x is string => !!x))].sort()
  // 絞り込み中のシリーズが消えた（削除・名前変更）ら「すべて」に戻す
  useEffect(() => {
    if (seriesFilter !== '' && seriesFilter !== NO_SERIES && !seriesOptions.includes(seriesFilter)) {
      setSeriesFilter('')
    }
  }, [games])
  const visibleGames = games.filter(g =>
    seriesFilter === ''        ? true
    : seriesFilter === NO_SERIES ? !g.series
    : g.series === seriesFilter
  )

  return (
    <div>
      <h1>試合一覧</h1>
      {/* シリーズ名の入力候補（表記ゆれ防止：既存の名前がサジェストされる） */}
      <datalist id="series-list">
        {seriesOptions.map(sName => <option key={sName} value={sName} />)}
      </datalist>
      <form onSubmit={add}>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        <select value={result} onChange={e => setResult(e.target.value)}>
          <option value="">結果（未定）</option>
          <option value="village_win">村勝利</option>
          <option value="wolf_win">人狼勝利</option>
          <option value="other">その他</option>
        </select>
        <input value={series} onChange={e => setSeries(e.target.value)} list="series-list" placeholder="シリーズ（任意）" />
        <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="メモ（任意）" />
        <button type="submit">試合を追加</button>
      </form>

      {/* シリーズで絞り込み */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '8px 0' }}>
        <span style={{ fontSize: 13 }}>シリーズ:</span>
        <select value={seriesFilter} onChange={e => setSeriesFilter(e.target.value)}>
          <option value="">すべて</option>
          {seriesOptions.map(sName => <option key={sName} value={sName}>{sName}</option>)}
          <option value={NO_SERIES}>（シリーズなし）</option>
        </select>
        <span style={{ fontSize: 13, color: '#666' }}>
          {visibleGames.length} 件{seriesFilter !== '' && `（全 ${games.length} 件中）`}
        </span>
      </div>
      <table>
        <thead>
          <tr>
            {deleteMode && <th />}
            <th>ID</th>
            <th>日付</th>
            <th>結果</th>
            <th>シリーズ</th>
            <th>メモ</th>
            <th style={{ textAlign: 'right' }}>
              {deleteMode ? (
                <>
                  <button onClick={execDelete} disabled={selected.size === 0}
                    style={{ marginRight: 8, color: 'red' }}>
                    {selected.size > 0 ? `${selected.size} 件削除` : '削除'}
                  </button>
                  <button className="secondary" onClick={toggleDeleteMode}>キャンセル</button>
                </>
              ) : (
                <button className="secondary" onClick={toggleDeleteMode}>削除</button>
              )}
            </th>
          </tr>
        </thead>
        <tbody>
          {visibleGames.map(g => (
            <tr key={g.id}>
              {deleteMode && (
                <td>
                  <input type="checkbox"
                    checked={selected.has(g.id)}
                    onChange={() => toggleSelect(g.id)} />
                </td>
              )}
              {editingId === g.id ? (
                <>
                  <td><Link to={`/games/${g.id}/view`}>{g.id}</Link></td>
                  <td>
                    <input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} />
                  </td>
                  <td>
                    <select value={editResult} onChange={e => setEditResult(e.target.value)}>
                      <option value="">結果（未定）</option>
                      <option value="village_win">村勝利</option>
                      <option value="wolf_win">人狼勝利</option>
                      <option value="other">その他</option>
                    </select>
                  </td>
                  <td>
                    <input value={editSeries} onChange={e => setEditSeries(e.target.value)} list="series-list" placeholder="シリーズ（任意）" />
                  </td>
                  <td>
                    <input value={editNotes} onChange={e => setEditNotes(e.target.value)} placeholder="メモ（任意）" />
                  </td>
                  <td style={{ textAlign: 'right', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button onClick={() => saveEdit(g.id)}>保存</button>
                    <button className="secondary" onClick={() => setEditingId(null)}>キャンセル</button>
                  </td>
                </>
              ) : (
                <>
                  <td><Link to={`/games/${g.id}/view`}>{g.id}</Link></td>
                  <td>{g.played_at?.slice(0, 10)}</td>
                  <td>{resultLabel(g.result)}</td>
                  <td>
                    {g.series
                      ? <a href="#" onClick={e => { e.preventDefault(); setSeriesFilter(g.series!) }}>{g.series}</a>
                      : '—'}
                  </td>
                  <td>{g.notes ?? '—'}</td>
                  <td style={{ textAlign: 'right', display: 'flex', gap: 12, justifyContent: 'flex-end', alignItems: 'center' }}>
                    {!deleteMode && (
                      <button className="secondary" onClick={() => startEdit(g)}>編集</button>
                    )}
                    <Link to={`/games/${g.id}`}>記録する →</Link>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
