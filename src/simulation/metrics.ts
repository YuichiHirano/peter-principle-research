import type { MonthlyReport, SimulationState } from '../domain/simulation'
export interface Exposure { personMonths: number; highPersonMonths: number; voluntary: number; highDepartures: number; incoming: number }
export const emptyExposure = (): Exposure => ({ personMonths: 0, highPersonMonths: 0, voluntary: 0, highDepartures: 0, incoming: 0 })
export function addExposure(total: Exposure, report: MonthlyReport): Exposure {
  return { personMonths: total.personMonths + report.headcountStart, highPersonMonths: total.highPersonMonths + report.highAbilityPersonMonths, voluntary: total.voluntary + report.voluntaryDepartures, highDepartures: total.highDepartures + report.highAbilityDepartures, incoming: total.incoming + report.incomingTransfers }
}
export function summarize(state: SimulationState, exposure = state.reports.reduce(addExposure, emptyExposure())) {
  const rate = (n: number, d: number) => d ? n / d * 100 : null
  const people = state.organization.employees
  return { month: state.month, output: state.totals.grossOutput, fit: people.length ? people.reduce((s, p) => s + p.abilities[p.role], 0) / people.length : null, outputPerPersonMonth: exposure.personMonths ? state.totals.grossOutput / exposure.personMonths : null, voluntaryRate: rate(exposure.voluntary, exposure.personMonths), highRate: rate(exposure.highDepartures, exposure.highPersonMonths), ...exposure }
}
export type Summary = ReturnType<typeof summarize>
export type Objective = 'output' | 'fit' | 'highRate'
export const OBJECTIVES = { output: '累積成果', fit: '平均適合度', highRate: '高能力者の転職率（低いほど良い）' } as const
export function meetsLimit(value: number | null, limit: string): boolean | null { return limit === '' || value === null || !Number.isFinite(Number(limit)) || Number(limit) < 0 ? null : value <= Number(limit) }
