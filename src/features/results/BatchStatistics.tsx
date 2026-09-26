import { useMemo, useState } from 'react'
import type { PairResult } from '../../simulation/batch'
import { OBJECTIVES, type Objective } from '../../simulation/metrics'
import { ANALYSIS_SEED, DRAW_TOLERANCE, pairedStatistics, RESAMPLES } from '../../simulation/statistics'
export function BatchStatistics({ rows, planned }: { rows: readonly PairResult[]; planned: number }) {
  const [metric, setMetric] = useState<Objective>('output')
  const diffs = useMemo(() => rows.flatMap((r) => r.a[metric] === null || r.b[metric] === null ? [] : [r.b[metric]! - r.a[metric]!]), [rows, metric])
  const stats = useMemo(() => pairedStatistics(diffs), [diffs])
  if (!stats) return <p className="help-text">集計できる完了ペアがありません。</p>
  const low = Math.min(0, stats.min); const high = Math.max(0, stats.max); const span = high - low || 1
  const x = (v: number) => 30 + (v - low) / span * 540
  const fmt = (n: number) => n.toLocaleString('ja-JP', { maximumFractionDigits: 2 })
  return <section aria-label="対になった制度差の統計"><div className="research-controls"><label>差を集計する指標<select value={metric} onChange={(e) => setMetric(e.target.value as Objective)}>{Object.entries(OBJECTIVES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></div><div className="history-summary"><span>平均 B − A <strong>{fmt(stats.mean)}</strong></span><span>平均差の95%区間 <strong>{fmt(stats.low)} 〜 {fmt(stats.high)}</strong></span><span>Bの勝ち / 引分 / 負け <strong>{((metric === 'highRate' ? stats.losses : stats.wins) / stats.n * 100).toFixed(0)}% / {(stats.draws / stats.n * 100).toFixed(0)}% / {((metric === 'highRate' ? stats.wins : stats.losses) / stats.n * 100).toFixed(0)}%</strong></span></div><figure className="batch-distribution"><figcaption>個別の会社ペアの差の分布（1点＝1組）</figcaption><svg viewBox="0 0 600 125" role="img" aria-label={`個別組の差は${fmt(stats.min)}から${fmt(stats.max)}。平均差の区間とは別の分布です。`}><line x1="30" x2="570" y1="90" y2="90" stroke="#b5c4b1" /><line x1={x(0)} x2={x(0)} y1="12" y2="95" stroke="#a8b6a3" strokeDasharray="3 3" />{diffs.map((d, i) => <circle key={i} cx={x(d)} cy={24 + i % 6 * 11} r="4" fill={d >= 0 ? '#3f7650' : '#ba7652'} opacity=".75"><title>完了ペア {i + 1}：{fmt(d)}</title></circle>)}<text x="30" y="114">{fmt(low)}</text><text x="570" y="114" textAnchor="end">{fmt(high)}</text><text x={x(0)} y="10" textAnchor="middle">0</text></svg></figure><p className="help-text">完了{rows.length} / 予定{planned}組、有効{stats.n}組。単位：{metric === 'output' ? '成果単位' : 'ポイント'}。引き分けは差の絶対値≤{DRAW_TOLERANCE}。{metric === 'highRate' ? '転職率は小さい方が良い指標です。' : '大きい方が良い指標です。'}95%区間はペア差の平均を{RESAMPLES.toLocaleString()}回bootstrapした百分位区間（解析シード {ANALYSIS_SEED}）。少数標本では不安定です。結果はこのモデルと条件の範囲で解釈してください。</p></section>
}
