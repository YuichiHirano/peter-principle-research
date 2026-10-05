import { ageAt } from '../../domain/organization'
import type { SimulationState } from '../../domain/simulation'

export function WorkforcePanel({ state }: { state: SimulationState }) {
  const people = state.organization.employees, config = state.organization.config
  const retirement = config.retirementAge ?? 65, enabled = config.retirementEnabled ?? true
  const ages = people.map((p) => ageAt(p, state.turn))
  const bins = [0, 30, 40, 50, 60].map((lower, index, bounds) => ({
    label: index === 0 ? '30歳未満' : index === 4 ? '60歳以上' : `${lower}代`,
    count: ages.filter((age) => age >= lower && age < (bounds[index + 1] ?? Infinity)).length,
  }))
  const latest = state.reports.at(-1)
  const near = enabled ? ages.filter((age) => age < retirement && age + 1 >= retirement).length : 0
  return <section className="game-card workforce-panel" aria-label="採用と世代交代">
    <div className="game-section-heading"><h2>採用と世代交代</h2><span className="game-footnote">入社 {config.entryAge ?? 22}歳 · 定年 {enabled ? `${retirement}歳` : 'なし'}</span></div>
    <div className="workforce-layout"><div><div className="workforce-metrics">
      <div><span>今期の新卒入社</span><strong>{latest?.graduateHires ?? 0}<small>人</small></strong></div>
      <div><span>今期の定年退職</span><strong>{latest?.retirements ?? 0}<small>人</small></strong></div>
      <div><span>今後1年に定年予定</span><strong>{near}<small>人</small></strong></div>
    </div><p className="game-footnote">累計：新卒 {state.reports.reduce((s, r) => s + r.graduateHires, 0)}人 / 定年 {state.reports.reduce((s, r) => s + r.retirements, 0)}人。新卒は{config.hiringCycle === 'annual' ? '毎年Q1' : '毎四半期'}に前期までの欠員を補充。年齢による能力の変化はありません。</p></div>
    <div className="age-distribution" aria-label="在籍社員の年齢分布">{bins.map((bin) => <div key={bin.label}><span>{bin.label}</span><div className="age-bar"><i style={{ width: `${100 * bin.count / Math.max(1, ...bins.map((b) => b.count))}%` }}/></div><b>{bin.count}人</b></div>)}</div></div>
  </section>
}
