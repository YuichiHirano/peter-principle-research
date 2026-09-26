import type { SimulationState } from '../../domain/simulation'
import { HIGH_ABILITY_THRESHOLD } from '../../simulation/constants'
export function TurnoverPanel({ state }: { state: SimulationState }) {
  const personMonths = state.reports.reduce((sum, report) => sum + report.headcountStart, 0)
  const highPersonMonths = state.reports.reduce((sum, report) => sum + report.highAbilityPersonMonths, 0)
  const natural = state.reports.reduce((sum, report) => sum + report.naturalDepartures, 0)
  const voluntary = state.reports.reduce((sum, report) => sum + report.voluntaryDepartures, 0)
  const high = state.reports.reduce((sum, report) => sum + report.highAbilityDepartures, 0)
  const rate = (count: number, exposure: number) => exposure ? (count / exposure * 100).toFixed(2) + '%' : '未計測'
  return <section className="turnover-panel" aria-label="離職と人材の流出"><div className="history-summary"><span>他社からの転入 <strong>{state.reports.reduce((sum, r) => sum + r.incomingTransfers, 0)}人</strong></span><span>自然退職 <strong>{natural}人</strong></span><span>転職 <strong>{voluntary}人</strong></span><span>全退職率 <strong>{rate(natural + voluntary, personMonths)}</strong></span><span>転職率 <strong>{rate(voluntary, personMonths)}</strong></span><span>高能力者の転職 <strong>{high}人 · {rate(high, highPersonMonths)}</strong></span></div><p className="help-text">期間：1〜{state.month}か月。全体の分母は在籍{personMonths}人月、高能力者は{highPersonMonths}人月。各月の月初在籍を合算しています。高能力者は入社時の実務能力{HIGH_ABILITY_THRESHOLD.toFixed(2)}以上（母集団上位20%相当）で固定します。</p></section>
}
