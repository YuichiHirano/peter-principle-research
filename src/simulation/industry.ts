import type { CompanyTrend, MarketCompany, SimulationState } from '../domain/simulation'
import { initialPoint, trendPoint } from './market'
import { RIVAL_STRATEGIES } from './strategies'
export { INDUSTRY_VERSION, RIVAL_STRATEGIES } from './strategies'
export type IndustryPoint = CompanyTrend
export type RivalState = MarketCompany
export interface IndustrySeries { id: string; name: string; title: string; color: string; history: readonly CompanyTrend[] }
export type IndustryMetric = 'output' | 'outputIndex' | 'fit'
export const INDUSTRY_METRICS = { output: '累積成果', outputIndex: '月次成果指数', fit: '平均適合度' }
export function companyHistory(state: SimulationState): CompanyTrend[] {
  let grossOutput = 0
  return [initialPoint(state), ...state.reports.map((r) => { grossOutput += r.grossOutput; return trendPoint({ ...state, reports: [r], totals: { grossOutput } }) })]
}
export function industrySeries(own: SimulationState, rivals: readonly MarketCompany[] = own.rivals ?? []): IndustrySeries[] {
  return [{ id: 'own', name: 'YOUR CO.', title: '自社 · A', color: '#254f46', history: companyHistory(own) }, ...rivals.map((r) => { const strategy = RIVAL_STRATEGIES.find((s) => s.id === r.id)!; return { id: r.id, name: strategy.name, title: strategy.title, color: strategy.color, history: r.history } })]
}
export function rankIndustry(series: readonly IndustrySeries[], metric: IndustryMetric, month: number) {
  const rows = series.map((s) => ({ ...s, point: s.history.find((p) => p.month === month), value: s.history.find((p) => p.month === month)?.[metric] ?? null }))
  return rows.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || Number(b.id === 'own') - Number(a.id === 'own') || a.id.localeCompare(b.id)).map((row, _, sorted) => ({ ...row, rank: row.value === null ? null : 1 + sorted.filter((s) => s.value !== null && s.value > row.value! + 1e-6).length }))
}
