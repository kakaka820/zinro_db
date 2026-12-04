// client/src/lib/labels.ts

// 画面表示用のラベル変換

export const resultLabel = (r: string | null) =>
  r === 'village_win' ? '村勝利'
  : r === 'wolf_win'  ? '人狼勝利'
  : r === 'other'     ? 'その他' : '—'

export const execLabel = (type: string) =>
  type === 'normal'             ? '通常吊り'
  : type === 'random'           ? 'ランダム吊り'
  : type === 'runoff_execution' ? '決選吊り'
  : '吊りなし'
