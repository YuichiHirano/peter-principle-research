import type { OrganizationConfig } from '../domain/organization'
import type { Policy } from '../domain/policy'
import type { SimulationState } from '../domain/simulation'
import { createOrganization } from './initialize'
import { advanceMonth, createSimulation, measurePerformance } from './month'
import { addExposure, emptyExposure, type Exposure } from './metrics'

export const INDUSTRY_VERSION = 1
export const RIVAL_STRATEGIES = [
  { id: 'merit', name: 'MERIT', title: '実績選抜', color: '#bc8251', description: '現職の観測実績で昇進者を選抜。研修・適性検査への追加投資はなし。', policy: { promotion: 'performance' } },
  { id: 'nova', name: 'NOVA', title: '適性検査で選抜', color: '#6884cb', description: '上位職の適性検査で昇進者を選抜。候補ごとに検査費が発生し、検査結果には測定誤差がある。', policy: { promotion: 'aptitude', evaluationWindow: 3 } },
  { id: 'grove', name: 'GROVE', title: '研修・成長評価', color: '#68946c', description: '全員の時間20%を研修へ。実績と成長推定を同じ重みで評価。能力向上には共通環境の「成長ON」が必要。', policy: { promotion: 'mixed', performanceWeight: 50, aptitudeWeight: 0, growthWeight: 50, evaluationWindow: 12, trainingTime: .2, trainingDirection: 'current', trainingTarget: 'all' } },
  { id: 'craft', name: 'CRAFT', title: '専門職・報酬手当', color: '#b477a2', description: '観測評価65以上で専門職へ。専門職手当30%、実績連動報酬10%。昇進は実績で選抜。', policy: { promotion: 'performance', specialistEnabled: true, specialistThreshold: 65, specialistPremium: .3, performanceBonus: .1 } },
  { id: 'chance', name: 'CHANCE', title: '抽選で昇進', color: '#60a5ad', description: '候補者から無作為に昇進者を選ぶ。研修・適性検査への追加投資はなし。', policy: { promotion: 'random' } },
] as const satisfies readonly { id: string; name: string; title: string; color: string; description: string; policy: Policy }[]

export interface IndustryPoint { month: number; net: number; output: number; outputIndex: number; satisfaction: number | null; fit: number | null; headcount: number; cost: number; turnover: number | null }
export interface RivalState { id: string; simulation: SimulationState; exposure: Exposure; history: IndustryPoint[] }
export interface IndustrySeries { id: string; name: string; title: string; color: string; history: IndustryPoint[] }
export type IndustryMetric = 'net' | 'outputIndex' | 'satisfaction'
export const INDUSTRY_METRICS = { net: '累積純成果', outputIndex: '月次成果指数', satisfaction: '在籍者の満足度' }
export function initialPoint(state: SimulationState): IndustryPoint {
  const employees = state.initialOrganization.employees
  return { month: 0, net: 0, output: 0, outputIndex: 100, satisfaction: employees.length ? employees.reduce((s, p) => s + (p.satisfaction ?? 65), 0) / employees.length : null, fit: employees.length ? employees.reduce((s, p) => s + p.abilities[p.role], 0) / employees.length : null, headcount: employees.length, cost: 0, turnover: null }
}
export function companyHistory(state: SimulationState): IndustryPoint[] {
  const baseline = measurePerformance(state.initialOrganization).grossOutput
  let net = 0, cost = 0, exposure = emptyExposure()
  return [initialPoint(state), ...state.reports.map((r) => { net += r.netOutput; cost += r.totalCost; exposure = addExposure(exposure, r); return { month: r.month, net, cost, output: r.grossOutput, outputIndex: baseline ? r.grossOutput / baseline * 100 : 0, satisfaction: r.headcountEnd ? r.averageSatisfaction : null, fit: r.headcountEnd ? r.averageFit : null, headcount: r.headcountEnd, turnover: exposure.personMonths ? exposure.voluntary / exposure.personMonths * 100 : null } })]
}
export function advanceRival(rival: RivalState): RivalState {
  const next = advanceMonth(rival.simulation), report = next.reports.at(-1)!
  const exposure = addExposure(rival.exposure, report)
  const baseline = measurePerformance(next.initialOrganization).grossOutput
  const point: IndustryPoint = { month: next.month, net: next.totals.netOutput, output: report.grossOutput, outputIndex: baseline ? report.grossOutput / baseline * 100 : 0, satisfaction: report.headcountEnd ? report.averageSatisfaction : null, fit: report.headcountEnd ? report.averageFit : null, headcount: report.headcountEnd, cost: next.totals.totalCost, turnover: exposure.personMonths ? exposure.voluntary / exposure.personMonths * 100 : null }
  return { id: rival.id, simulation: { ...next, reports: next.reports.slice(-12), departures: [] }, exposure, history: [...rival.history, point] }
}
export function createIndustry(config: OrganizationConfig, month = 0): RivalState[] {
  const initial = createOrganization(config)
  let rivals = RIVAL_STRATEGIES.map((strategy): RivalState => { const simulation = createSimulation(initial, strategy.policy); return { id: strategy.id, simulation, exposure: emptyExposure(), history: [initialPoint(simulation)] } })
  for (let i = 0; i < month; i++) rivals = rivals.map(advanceRival)
  return rivals
}
export function industrySeries(own: SimulationState, rivals: readonly RivalState[]): IndustrySeries[] {
  return [{ id: 'own', name: 'YOUR CO.', title: '自社 · A', color: '#254f46', history: companyHistory(own) }, ...rivals.map((r) => { const strategy = RIVAL_STRATEGIES.find((s) => s.id === r.id)!; return { id: r.id, name: strategy.name, title: strategy.title, color: strategy.color, history: r.history } })]
}
export function rankIndustry(series: readonly IndustrySeries[], metric: IndustryMetric, month: number) {
  const rows = series.map((s) => ({ ...s, point: s.history.find((p) => p.month === month), value: s.history.find((p) => p.month === month)?.[metric] ?? null }))
  return rows.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || Number(b.id === 'own') - Number(a.id === 'own') || a.id.localeCompare(b.id)).map((row, _, sorted) => ({ ...row, rank: row.value === null ? null : 1 + sorted.filter((s) => s.value !== null && s.value > row.value! + 1e-6).length }))
}
