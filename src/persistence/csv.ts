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
const UNITS = { output: '成果単位', fit: '0〜100、期末在籍者の役職能力平均', outputPerPersonTurn: '成果単位 / 在籍人四半期', voluntaryRate: '% / 在籍人四半期', highRate: '% / 高能力者人四半期', personTurns: '期首在籍人四半期', highPersonTurns: '期首高能力者人四半期', voluntary: '他社への転出人数', highDepartures: '高能力者の転出人数', incoming: '他社からの転入人数', turn: '開始からのターン数' }
export function quarterlyExport(state: SimulationState, company: 'A' | 'B', name: string, id: string): ExportBundle {
  let cumulative = 0
  const rows = state.reports.map((r): Record<string, Cell> => {
    cumulative += r.grossOutput
    return { experiment_id: id, name, model_version: MODEL_VERSION, seed: state.organization.config.seed, company, turn: r.turn, gross_output: r.grossOutput, cumulative_output: cumulative, headcount_start: r.headcountStart, headcount_end: r.headcountEnd, vacancies: r.vacancyCount, mismatch_pct: r.headcountEnd ? r.mismatchRate * 100 : null, mean_fit: r.headcountEnd ? r.averageFit : null, observed_score: r.observations.length ? r.averageKpi : null, natural_departures: r.naturalDepartures, retirements: r.retirements, graduate_hires: r.graduateHires, incoming_transfers: r.incomingTransfers, voluntary_departures: r.voluntaryDepartures, high_ability_departures: r.highAbilityDepartures, high_ability_person_turns: r.highAbilityPersonTurns, voluntary_rate_pct: r.headcountStart ? r.voluntaryDepartures / r.headcountStart * 100 : null, high_rate_pct: r.highAbilityPersonTurns ? r.highAbilityDepartures / r.highAbilityPersonTurns * 100 : null }
  })
  const columns = rows[0] ? Object.keys(rows[0]) : ['experiment_id', 'name', 'model_version', 'seed', 'company', 'turn']
  return { id, csv: toCsv(columns, rows), metadata: { exportSchemaVersion: 4, experimentId: id, name, modelVersion: MODEL_VERSION, kind: 'quarterly', company, period: { fromTurn: rows.length ? 1 : null, throughTurn: state.turn, plannedTurns: state.organization.config.duration ?? 40 }, config: state.organization.config, policyTimeline: state.policyTimeline, columns, units: { '*output*': '成果単位', '*rate_pct': '% / 期首在籍人四半期（highは高能力者に限定）', mismatch_pct: '期末在籍者に占める割合 %', '*person_turns': '人四半期', '*headcount*, *departures, incoming_transfers, vacancies': '人数 / 席数', 'observed_score, mean_fit': '0〜100' }, missing: '欠測・分母0は空セル、0は測定値0。', textSafety: '数式の開始文字を持つ文字列はアポストロフィで保護。UTF-8 BOM、CRLF、CSV引用符は二重化。' } }
}
export function batchExport(experiment: Experiment, pairs: readonly PairResult[], planned: number, name: string, id: string): ExportBundle {
  const metrics = Object.keys(UNITS) as (keyof PairResult['a'])[]
  const columns = ['experiment_id', 'name', 'model_version', 'pair', 'seed', ...metrics.flatMap((key) => ['a_' + key, 'b_' + key, 'delta_' + key])]
  const rows = pairs.map((pair): Record<string, Cell> => { const row: Record<string, Cell> = { experiment_id: id, name, model_version: MODEL_VERSION, pair: pair.index + 1, seed: pair.seed }; for (const key of metrics) { const a = pair.a[key], b = pair.b[key]; row['a_' + key] = a; row['b_' + key] = b; row['delta_' + key] = a === null || b === null ? null : b - a } return row })
  return { id, csv: toCsv(columns, rows), metadata: { exportSchemaVersion: 4, experimentId: id, name, modelVersion: MODEL_VERSION, kind: 'paired-batch', plannedPairs: planned, completedPairs: pairs.length, experiment, columns, units: UNITS, prefixes: { a: 'A社', b: 'B社', delta: 'B−A、率の差はポイント' }, analysis: { seed: ANALYSIS_SEED, resamples: RESAMPLES, drawTolerance: DRAW_TOLERANCE }, missing: '欠測・分母0は空セル。完了したペアのみ。', textSafety: '数式の開始文字を持つ文字列はアポストロフィで保護。UTF-8 BOM、CRLF。' } }
}
