import { ROLE_LABELS } from '../../domain/organization'
import { PROMOTION_LABELS } from '../../domain/policy'
import type { SimulationState } from '../../domain/simulation'
export function EmployeeTimeline({ state, id }: { state: SimulationState; id: string }) {
  const rows = state.reports.filter((r) => r.observations.some((o) => o.employeeId === id) || r.events.some((e) => e.kind !== 'vacancy' && e.employee.id === id))
  return <details className="employee-history"><summary>評価・昇進・転職の履歴（{rows.length}ターン）</summary><p className="help-text">自社に在籍した期間の評価と人事を表示します。</p><ol className="employee-timeline">{rows.map((r) => {
    const obs = r.observations.find((o) => o.employeeId === id), offer = r.offers.find((o) => o.employeeId === id)
    return <li key={r.turn}><strong>{r.turn}ターン目 · {obs ? ROLE_LABELS[obs.role] : '入社'}</strong><div>観測評価 {obs?.score.toFixed(1) ?? '未観測'}</div>{r.events.map((e) => e.kind === 'promotion' && e.candidates.some((c) => c.employeeId === id) ? <div key={e.id}>{ROLE_LABELS[e.employee.role]}の選考：{e.employee.id === id ? '昇進' : '見送り'}（{PROMOTION_LABELS[e.rule]}）。選考点 {e.candidates.find((c) => c.employeeId === id)!.totalScore.toFixed(1)}。</div> : e.kind === 'transfer' && e.employee.id === id ? <div key={e.id}>{e.offer.fromName}から転入。見込み {e.offer.currentOutlook.toFixed(1)} → {e.offer.targetOutlook.toFixed(1)}。</div> : e.kind === 'departure' && e.employee.id === id ? <div key={e.id}>{e.reason === 'retirement' ? '定年退職' : e.reason === 'natural' ? 'その他の退職' : `${e.offer?.toName ?? '他社'}へ転職`}</div> : null)}{offer && <div>希望先：{offer.toName}。見込み {offer.currentOutlook.toFixed(1)} → {offer.targetOutlook.toFixed(1)}（差 +{offer.advantage.toFixed(1)}）。{offer.accepted ? '移動成立。' : '空席・受入選考の条件が満たされず残留。'}</div>}</li>
  })}</ol></details>
}
