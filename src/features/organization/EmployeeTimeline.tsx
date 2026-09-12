import { ROLE_LABELS } from '../../domain/organization'
import { PROMOTION_LABELS } from '../../domain/policy'
import type { SimulationState } from '../../domain/simulation'
export function EmployeeTimeline({ state, id }: { state: SimulationState; id: string }) {
  const rows = state.reports.filter((r) => r.observations.some((o) => o.employeeId === id) || r.events.some((e) => e.kind !== 'vacancy' && e.employee.id === id))
  return <details className="employee-history"><summary>評価・待遇・人事の履歴（{rows.length}か月）</summary><p className="help-text">評価と支給は月初の役職、満足度は月末または退職直前の記録です。昇進候補に入った選考も表示します。</p><ol className="employee-timeline">{rows.map((r) => {
    const obs = r.observations.find((o) => o.employeeId === id)
    const pay = r.compensation.find((c) => c.employeeId === id)
    const exit = r.events.find((e) => e.kind === 'departure' && e.employee.id === id)
    const person = exit?.kind === 'departure' ? exit.employee : r.employees.find((p) => p.id === id)
    const offer = r.offers.find((o) => o.employeeId === id)
    return <li key={r.month}><strong>{r.month}か月目 · {obs ? ROLE_LABELS[obs.role] : '入社'}</strong><div>観測評価 {obs?.score.toFixed(1) ?? '未観測'} · 支給 {pay?.totalPay.toFixed(1) ?? 'なし'} · 満足度 {person?.satisfaction?.toFixed(1) ?? '未計測'}</div>{r.events.map((e) => e.kind === 'promotion' && e.candidates.some((c) => c.employeeId === id) ? <div key={e.id}>{ROLE_LABELS[e.employee.role]}の選考：{e.employee.id === id ? '昇進' : '見送り'}（{PROMOTION_LABELS[e.rule]}、観測{e.evaluationWindow}か月窓）。本人の選考点 {e.candidates.find((c) => c.employeeId === id)!.totalScore.toFixed(1)}。</div> : e.kind === 'specialist' && e.employee.id === id ? <div key={e.id}>専門等級を認定 · 評価 {e.observedScore.toFixed(1)} / 基準 {e.threshold}</div> : null)}{offer && <div>社外オファー：{ROLE_LABELS[offer.role]}・給与 {offer.pay.toFixed(1)}。社外期待満足度 {offer.outsideSatisfaction.toFixed(1)} − 転職負担 {offer.switchingCost.toFixed(1)} − 現職満足度 {offer.currentSatisfaction.toFixed(1)} ＝ 改善幅 {offer.advantage.toFixed(1)}。{offer.accepted ? '5を超えるため承諾。' : '5以下のため辞退。'}</div>}{exit?.kind === 'departure' && <div><strong>{exit.reason === 'voluntary' ? '転職' : '自然退職'}</strong>{person?.satisfactionFactors && <span> · 納得度：報酬 {person.satisfactionFactors.pay.toFixed(1)}、昇進 {person.satisfactionFactors.career.toFixed(1)}、専門性 {person.satisfactionFactors.specialty.toFixed(1)}。</span>}</div>}</li>
  })}</ol><p className="help-text">記録されたモデル内の判断要因です。別の待遇や昇進を与えた場合の結果は、分岐実験で確かめてください。</p></details>
}
