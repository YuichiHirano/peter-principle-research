import { MODEL_VERSION } from '../domain/organization'
import type { SimulationState } from '../domain/simulation'
import type { Experiment, PairResult } from '../simulation/batch'
import { ANALYSIS_SEED, DRAW_TOLERANCE, RESAMPLES } from '../simulation/statistics'
export type Cell = string | number | null
export function csvCell(value: Cell): string {
  if (value === null) return ''
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  const protectedValue = /^\s*[=+\-@]/u.test(value) || /^[\t\r\n]/.test(value) ? "'" + value : value
  return '"' + protectedValue.replaceAll('"', '""') + '"'
}
export function toCsv(columns: readonly string[], rows: readonly Record<string, Cell>[]): string { return '\uFEFF' + [columns.map(csvCell).join(','), ...rows.map((row) => columns.map((column) => csvCell(row[column] ?? null)).join(','))].join('\r\n') + '\r\n' }
export interface ExportBundle { id: string; csv: string; metadata: Record<string, unknown> }
const UNITS = { net: '成果単位（総成果−費用）', gross: '成果単位', cost: 'コスト単位', satisfaction: '0〜100、在籍者', departedSatisfaction: '0〜100、退職直前平均', outputPerPersonMonth: '成果単位 / 在籍人月', voluntaryRate: '% / 在籍人月', highRate: '% / 高能力者人月', personMonths: '月初在籍人月', highPersonMonths: '月初高能力者人月', voluntary: '自発的退職人数', highDepartures: '高能力者の自発的退職人数', departedSatisfactionSum: '退職直前満足度の合計', departedCount: '自然退職を含む人数', month: '開始からの月数' }
export function monthlyExport(state: SimulationState, company: 'A' | 'B', name: string, id: string): ExportBundle {
  let cumulativeNet = 0, cumulativeCost = 0
  const rows = state.reports.map((r): Record<string, Cell> => {
    cumulativeNet += r.netOutput; cumulativeCost += r.totalCost
    return { experiment_id: id, name, model_version: MODEL_VERSION, seed: state.organization.config.seed, company, month: r.month, gross_output: r.grossOutput, total_cost: r.totalCost, net_output: r.netOutput, cumulative_net_output: cumulativeNet, cumulative_cost: cumulativeCost, payroll: r.payroll, bonus_pay_in_payroll: r.bonusPay, specialist_pay_in_payroll: r.specialistPay, hiring_cost: r.hiringCost, assessment_cost: r.assessmentCost, training_cost: r.trainingCost, headcount_start: r.headcountStart, headcount_end: r.headcountEnd, vacancies: r.vacancyCount, mismatch_pct: r.headcountEnd ? r.mismatchRate * 100 : null, mean_fit: r.headcountEnd ? r.averageFit : null, observed_kpi: r.observations.length ? r.averageKpi : null, satisfaction: r.headcountEnd ? r.averageSatisfaction : null, natural_departures: r.naturalDepartures, voluntary_departures: r.voluntaryDepartures, high_ability_departures: r.highAbilityDepartures, high_ability_person_months: r.highAbilityPersonMonths, voluntary_rate_pct: r.headcountStart ? r.voluntaryDepartures / r.headcountStart * 100 : null, high_rate_pct: r.highAbilityPersonMonths ? r.highAbilityDepartures / r.highAbilityPersonMonths * 100 : null }
  })
  const columns = rows[0] ? Object.keys(rows[0]) : ['experiment_id', 'name', 'model_version', 'seed', 'company', 'month']
  return { id, csv: toCsv(columns, rows), metadata: { exportSchemaVersion: 1, experimentId: id, name, modelVersion: MODEL_VERSION, kind: 'monthly', company, period: { fromMonth: rows.length ? 1 : null, throughMonth: state.month, plannedMonths: state.organization.config.duration ?? 120 }, config: state.organization.config, policyTimeline: state.policyTimeline, columns, units: { '*output*': '成果単位', '*cost*': 'コスト単位', '*pay*': 'コスト単位・加算給与はpayrollに含む', '*rate_pct': '% / 月初在籍人月（highは高能力者に限定）', mismatch_pct: '月末在籍者に占める割合 %', '*person_months': '人月', '*headcount*, *departures, vacancies': '人数 / 席数', 'satisfaction, observed_kpi, mean_fit': '0〜100' }, missing: '欠測・分母0は空セル、0は測定値0。', textSafety: '数式の開始文字を持つ文字列はアポストロフィで保護。UTF-8 BOM、CRLF、CSV引用符は二重化。' } }
}
export function batchExport(experiment: Experiment, pairs: readonly PairResult[], planned: number, name: string, id: string): ExportBundle {
  const metrics = Object.keys(UNITS) as (keyof PairResult['a'])[]
  const columns = ['experiment_id', 'name', 'model_version', 'pair', 'seed', ...metrics.flatMap((key) => ['a_' + key, 'b_' + key, 'delta_' + key])]
  const rows = pairs.map((pair): Record<string, Cell> => { const row: Record<string, Cell> = { experiment_id: id, name, model_version: MODEL_VERSION, pair: pair.index + 1, seed: pair.seed }; for (const key of metrics) { const a = pair.a[key], b = pair.b[key]; row['a_' + key] = a; row['b_' + key] = b; row['delta_' + key] = a === null || b === null ? null : b - a } return row })
  return { id, csv: toCsv(columns, rows), metadata: { exportSchemaVersion: 1, experimentId: id, name, modelVersion: MODEL_VERSION, kind: 'paired-batch', plannedPairs: planned, completedPairs: pairs.length, experiment, columns, units: UNITS, prefixes: { a: 'A社', b: 'B社', delta: 'B−A、率の差はポイント' }, analysis: { seed: ANALYSIS_SEED, resamples: RESAMPLES, drawTolerance: DRAW_TOLERANCE }, missing: '欠測・分母0は空セル。完了したペアのみ。', textSafety: '数式の開始文字を持つ文字列はアポストロフィで保護。UTF-8 BOM、CRLF。' } }
}
