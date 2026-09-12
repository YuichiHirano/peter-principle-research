import type { MonthlyReport, SimulationState } from '../domain/simulation'
export interface Exposure { personMonths: number; highPersonMonths: number; voluntary: number; highDepartures: number; departedSatisfactionSum: number; departedCount: number }
export const emptyExposure = (): Exposure => ({ personMonths: 0, highPersonMonths: 0, voluntary: 0, highDepartures: 0, departedSatisfactionSum: 0, departedCount: 0 })
export function addExposure(total: Exposure, report: MonthlyReport): Exposure {
  const departed = report.events.filter((event) => event.kind === 'departure')
  return { personMonths: total.personMonths + report.headcountStart, highPersonMonths: total.highPersonMonths + report.highAbilityPersonMonths, voluntary: total.voluntary + report.voluntaryDepartures, highDepartures: total.highDepartures + report.highAbilityDepartures, departedSatisfactionSum: total.departedSatisfactionSum + departed.reduce((sum, event) => sum + (event.employee.satisfaction ?? 65), 0), departedCount: total.departedCount + departed.length }
}
export function summarize(state: SimulationState, exposure = state.reports.reduce(addExposure, emptyExposure())) {
  const rate = (n: number, d: number) => d ? n / d * 100 : null
  return { month: state.month, net: state.totals.netOutput, gross: state.totals.grossOutput, cost: state.totals.totalCost, satisfaction: state.organization.employees.length ? state.organization.employees.reduce((sum, p) => sum + (p.satisfaction ?? 65), 0) / state.organization.employees.length : null, departedSatisfaction: exposure.departedCount ? exposure.departedSatisfactionSum / exposure.departedCount : null, outputPerPersonMonth: exposure.personMonths ? state.totals.grossOutput / exposure.personMonths : null, voluntaryRate: rate(exposure.voluntary, exposure.personMonths), highRate: rate(exposure.highDepartures, exposure.highPersonMonths), ...exposure }
}
export type Summary = ReturnType<typeof summarize>
export type Objective = 'net' | 'satisfaction' | 'highRate'
export const OBJECTIVES = { net: '累積純成果', satisfaction: '在籍者の満足度', highRate: '高能力者の転職率（低いほど良い）' } as const
export function meetsLimit(value: number | null, limit: string): boolean | null { return limit === '' || value === null || !Number.isFinite(Number(limit)) || Number(limit) < 0 ? null : value <= Number(limit) }
