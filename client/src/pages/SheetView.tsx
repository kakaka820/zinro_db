import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api } from '../api'
import type {
  Participant, Vote, Execution, NightKill, CoEvent, SeerResult, MediumResult, KnightGuard,
} from '../types'
import CoStatusTable from './CoStatusTable'
import ExecutionKillTable from './ExecutionKillTable'
import VoteMatrix from './VoteMatrixView'

// ── 紙面風表示 ────────────────────────────────────────────────────
// 記録用紙のように、全日分を一画面にまとめて見るための読み取り専用ビュー。
//   左：CO状況 → 決戦対象/少数側投票者/2回目決戦 → 吊り・噛み・護衛・霊結果
//   右：通常投票の履歴（1日目、2日目、…）
type Props = {
  gameId:        string
  participants:  Participant[]
  executions:    Execution[]
  nightKills:    NightKill[]
  coEvents:      CoEvent[]
  seerResults:   SeerResult[]
  mediumResults: MediumResult[]
  knightGuards:  KnightGuard[]
  isFake:        (co: CoEvent) => boolean
}

export default function SheetView({
  gameId, participants, executions, nightKills, coEvents,
  seerResults, mediumResults, knightGuards, isFake,
}: Props) {
  // ── 試合の最終日（列数）─────────────────────────────────────────
  const maxDay = Math.max(
    1,
    ...executions.map(e => e.day_number),
    ...nightKills.map(n => n.day_number),
    ...knightGuards.map(g => g.day_number),
    ...mediumResults.map(r => r.day_number),
  )
  const days = Array.from({ length: maxDay }, (_, i) => i + 1)

  // ── 全日分の投票を取得（GameView は選択中の1日分しか持っていないため）────
  const [votesByDay, setVotesByDay] = useState<Record<number, Vote[]>>({})
  useEffect(() => {
    let cancelled = false
    Promise.all(
      days.map(d =>
        api.get<Vote[]>(`/votes/game/${gameId}/day/${d}`).catch(() => [] as Vote[])
      )
    ).then(lists => {
      if (cancelled) return
      const m: Record<number, Vote[]> = {}
      days.forEach((d, i) => { m[d] = lists[i] })
      setVotesByDay(m)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, maxDay])



// ── 何日目まで表示するか（null = 全部）─────────────────────────────
  // 通常表示の「何日目」と同じルールで絞り込む：
  //   CO・結果は N日目までに開示されたもの／吊りは N日目まで／噛み・護衛・霊結果は前日まで。
  const [step, setStep] = useState<number | null>(1)   // 最初は1日目から（null にすると「全部」から）
  const stepDay = step == null ? null : Math.min(step, maxDay)   // 試合の日数を超えないように
  const shownDay = stepDay ?? maxDay                              // 投票・決選行はこの日まで表示
  const cut = stepDay ?? Infinity                                 // CO・結果の開示日の上限
  const goPrev = () => setStep(stepDay == null ? maxDay : Math.max(1, stepDay - 1))
  const goNext = () => setStep(stepDay == null ? null : stepDay >= maxDay ? null : stepDay + 1)


  

  // ── 決選まわりの3行 ─────────────────────────────────────────────
  const num = (pid: number) =>
    participants.find(p => p.id === pid)?.participant_number ?? 0
  const sortNums = (a: number[]) => [...a].sort((x, y) => x - y)

  // 決選の候補者（＝その決選投票で票を受けた人）の番号
  const candidates = (list: Vote[]) =>
    sortNums([...new Set(list.map(v => num(v.target_id)))])

  // 少数側投票者：決選で、最多得票ではなかった候補に入れた人の番号。
  // 最多が同数（さらに決選になるケース）の場合は「少数側」が決まらないので空。
  // 無効票（is_discard）は数えない。
  const minorityVoters = (list: Vote[]) => {
    const valid = list.filter(v => !v.is_discard)
    const counts = new Map<number, number>()
    valid.forEach(v => counts.set(v.target_id, (counts.get(v.target_id) ?? 0) + 1))
    if (counts.size === 0) return []
    const top = Math.max(...counts.values())
    const topTargets = [...counts.values()].filter(c => c === top).length
    if (topTargets > 1) return []
    return sortNums(valid.filter(v => (counts.get(v.target_id) ?? 0) < top).map(v => num(v.voter_id)))
  }

  const rowsFor = (pick: (vs: Vote[]) => number[]) =>
    days.map(d => d <= shownDay ? pick(votesByDay[d] ?? []).join(' ') : '')

  const topRows = [
    { label: '決戦対象',     cells: rowsFor(vs => candidates(vs.filter(v => v.vote_type === 'runoff'))) },
    { label: '少数側投票者', cells: rowsFor(vs => minorityVoters(vs.filter(v => v.vote_type === 'runoff'))) },
    { label: '2回目少数側',  cells: rowsFor(vs => minorityVoters(vs.filter(v => v.vote_type === 'runoff2'))) },
  ]

  // ── 役職一覧（1人1行）─────────────────────────────────────────────
  // 並び順は入力画面（ParticipantSection）と同じ：人狼 → 狂人 → 占い師 → 霊媒師 → 騎士 → その他。
  // 村人は紙の記録用紙と同じく載せない（載せたい場合は下の filter を外す）。
  const ROLE_ORDER = ['人狼', '狂人', '占い師', '霊媒師', '騎士']
  const roleRank = (name: string) => {
    const i = ROLE_ORDER.indexOf(name)
    return i === -1 ? ROLE_ORDER.length : i
  }
  const roleLines = participants
    .filter(p => p.role_name && p.role_name !== '村人')
    .sort((a, b) =>
      roleRank(a.role_name) - roleRank(b.role_name) ||
      (a.participant_number ?? 999) - (b.participant_number ?? 999)
    )

  // ── 一画面に収める（横幅・高さに合わせて自動縮小。最小50%）─────────────
  const outerRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const [scale,  setScale]  = useState(1)
  const [innerH, setInnerH] = useState(0)

  useLayoutEffect(() => {
    const fit = () => {
      const o = outerRef.current
      const i = innerRef.current
      if (!o || !i) return
      const w = i.scrollWidth
      const h = i.scrollHeight
      if (!w || !h) return
      const s = Math.max(0.5, Math.min(1, o.clientWidth / w, (window.innerHeight - 140) / h))
      setScale(s)
      setInnerH(h)
    }
    fit()
    const ro = new ResizeObserver(fit)
    if (outerRef.current) ro.observe(outerRef.current)
    if (innerRef.current) ro.observe(innerRef.current)
    window.addEventListener('resize', fit)
    return () => { ro.disconnect(); window.removeEventListener('resize', fit) }
  })

  // 通常投票がある最後の日まで、日付順に1列で並べる。
  // 日付ラベルは出さない（上から1日目、2日目…）ので、途中の日が抜けて順番がずれないよう、
  // 投票のない日も空の表として並べる。
  const lastVoteDay = Math.max(
    0, ...days.filter(d => (votesByDay[d] ?? []).some(v => v.vote_type === 'normal'))
  )
  const voteDays = days.filter(d => d <= lastVoteDay)

  return (
    <div className="card" style={{ padding: 8 }}>
{/* 日ごとに順番に見る：◀ 前の日 / 1日目… / 全部 / 次の日 ▶ */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
        <button className="secondary" style={{ fontSize: 12, padding: '2px 10px' }}
          onClick={goPrev} disabled={stepDay === 1}>◀ 前の日</button>
        {days.map(d => (
          <button key={d} className={stepDay === d ? undefined : 'secondary'}
            style={{ fontSize: 12, padding: '2px 10px' }} onClick={() => setStep(d)}>
            {d}日目
          </button>
        ))}
        <button className={stepDay == null ? undefined : 'secondary'}
          style={{ fontSize: 12, padding: '2px 10px' }} onClick={() => setStep(null)}>
          全部
        </button>
        <button className="secondary" style={{ fontSize: 12, padding: '2px 10px' }}
          onClick={goNext} disabled={stepDay == null}>次の日 ▶</button>
      </div>
      <div ref={outerRef} style={{ width: '100%', height: innerH ? innerH * scale : undefined, overflow: 'hidden' }}>
        <div
          ref={innerRef}
          style={{
            display: 'flex', gap: 16, alignItems: 'flex-start',
            width: 'max-content',
            transform: `scale(${scale})`, transformOrigin: 'top left',
          }}
        >
          {/* 左：CO状況 ＋ 決選の3行 ＋ 吊り・噛み・護衛・霊結果 */}
          <div>
            <CoStatusTable
              participants={participants}
              coEvents={coEvents.filter(c => c.co_day != null && c.co_day <= cut)}
seerResults={seerResults.filter(r => r.disclosed_day != null && r.disclosed_day <= cut)}
              mediumResults={mediumResults.filter(r => r.disclosed_day != null && r.disclosed_day <= cut)}
knightGuards={knightGuards.filter(g => g.disclosed_day != null && g.disclosed_day <= cut)}
              isFake={isFake}
              nightKills={nightKills}
            />
            <div style={{ marginTop: 8, display: 'flex', gap: 16, alignItems: 'flex-start' }}>
              <div style={{ flex: 'none' }}>
                <ExecutionKillTable
                  participants={participants}
                  executions={executions}
                  nightKills={nightKills}
                  knightGuards={knightGuards}
                  coEvents={coEvents}
                  mediumResults={mediumResults}
                  maxDay={maxDay}
                  viewDay={stepDay ?? maxDay + 1}  // 全日分を見せる（噛み・護衛は「前日まで」なので +1）
                  topRows={topRows}
                />
              </div>

              {/* 役職一覧：吊り・噛み表の右の空きスペースに、1人1行で出す */}
              <table style={{ borderCollapse: 'collapse', width: 'auto', margin: 0, flex: 'none', visibility: stepDay == null ? 'visible' : 'hidden' }}>
                <tbody>
                  {roleLines.map(p => (
                    <tr key={p.id}>
                      <td style={{ border: '1px solid #bbb', padding: '2px 6px', fontSize: 11, fontWeight: 'bold', background: '#fafafa', whiteSpace: 'nowrap' }}>
                        {p.role_name}
                      </td>
                      <td style={{ border: '1px solid #bbb', padding: '2px 6px', fontSize: 11, textAlign: 'center' }}>
                        {p.participant_number ?? '?'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 右：通常投票の履歴（上から1日目、2日目、…／1列／日付ラベルなし） */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {voteDays.map(d => (
          <div key={d} style={{ visibility: d <= shownDay ? 'visible' : 'hidden' }}>
              <VoteMatrix
                key={d}
                participants={participants}
                votes={(votesByDay[d] ?? []).filter(v => v.vote_type === 'normal')}
                label={null}
                showVoteOrder={d === 1}
                compact
              />
            </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
