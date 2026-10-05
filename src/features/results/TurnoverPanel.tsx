import type { SimulationState } from '../../domain/simulation'
import { HIGH_ABILITY_THRESHOLD } from '../../simulation/constants'
export function TurnoverPanel({ state }: { state: SimulationState }) {
  const personTurns = state.reports.reduce((sum, report) => sum + report.headcountStart, 0)
  const highPersonTurns = state.reports.reduce((sum, report) => sum + report.highAbilityPersonTurns, 0)
  const natural = state.reports.reduce((sum, report) => sum + report.naturalDepartures, 0)
  const retirements = state.reports.reduce((sum, report) => sum + report.retirements, 0)
  const voluntary = state.reports.reduce((sum, report) => sum + report.voluntaryDepartures, 0)
  const high = state.reports.reduce((sum, report) => sum + report.highAbilityDepartures, 0)
  const rate = (count: number, exposure: number) => exposure ? (count / exposure * 100).toFixed(2) + '%' : '未計測'
  return <section className="turnover-panel" aria-label="離職と人材の流出"><div className="history-summary"><span>他社からの転入 <strong>{state.reports.reduce((sum, r) => sum + r.incomingTransfers, 0)}人</strong></span><span>定年退職 <strong>{retirements}人</strong></span><span>その他の退職 <strong>{natural}人</strong></span><span>転職 <strong>{voluntary}人</strong></span><span>全退職率 <strong>{rate(natural + retirements + voluntary, personTurns)}</strong></span><span>転職率 <strong>{rate(voluntary, personTurns)}</strong></span><span>高能力者の転職 <strong>{high}人 · {rate(high, highPersonTurns)}</strong></span></div><p className="help-text">期間：1〜{state.turn}ターン。全体の分母は在籍{personTurns}人四半期、高能力者は{highPersonTurns}人四半期。各四半期の期首在籍を合算しています。高能力者は入社時の実務能力{HIGH_ABILITY_THRESHOLD.toFixed(2)}以上（母集団上位20%相当）で固定します。</p></section>
}
