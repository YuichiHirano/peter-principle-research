import type { OrganizationConfig } from '../domain/organization'
import type { Policy } from '../domain/policy'
import { createOrganization } from './initialize'
import { advanceMonth, createSimulation } from './month'
import { addExposure, emptyExposure, summarize, type Summary } from './metrics'
import { keyedUniform } from './random'
export interface Experiment { config: OrganizationConfig; policyA: Policy; policyB: Policy }
export interface PairResult { index: number; seed: string; a: Summary; b: Summary }
export interface BatchRequest { id: number; experiment: Experiment; count: 10 | 30 | 100 }
export interface BatchMessage { id: number; row?: PairResult; elapsedMs: number; done?: boolean; error?: string }
export function pairSeed(seed: string, index: number) { return `pair-${Math.floor(keyedUniform(seed, 'batch-v1', index) * 4294967296).toString(16)}-${index + 1}` }
export function runPair(experiment: Experiment, index: number): PairResult {
  const seed = pairSeed(experiment.config.seed, index)
  const config = { ...experiment.config, seed }
  const run = (policy: Policy) => {
    let state = createSimulation(createOrganization(config), policy)
    let exposure = emptyExposure()
    for (let month = 0; month < (config.duration ?? 120); month++) {
      state = advanceMonth(state)
      exposure = addExposure(exposure, state.reports.at(-1)!)
      // All policy history windows are at most 12 months. Keep only what the next month needs.
      state = { ...state, reports: state.reports.slice(-12), departures: [] }
    }
    return summarize(state, exposure)
  }
  return { index, seed, a: run(experiment.policyA), b: run(experiment.policyB) }
}
export function executeBatch(request: BatchRequest, emit: (message: BatchMessage) => void) {
  const start = performance.now()
  try {
    if (![10, 30, 100].includes(request.count)) throw new Error('組数は10・30・100から選んでください。')
    for (let index = 0; index < request.count; index++) emit({ id: request.id, row: runPair(request.experiment, index), elapsedMs: performance.now() - start })
    emit({ id: request.id, done: true, elapsedMs: performance.now() - start })
  } catch (error) { emit({ id: request.id, error: error instanceof Error ? error.message : '実行に失敗しました。', elapsedMs: performance.now() - start }) }
}

export function replayPair(experiment: Experiment, row: PairResult) {
  const initial = createOrganization({ ...experiment.config, seed: row.seed })
  let a = createSimulation(initial, experiment.policyA)
  let b = createSimulation(initial, experiment.policyB)
  for (let month = 0; month < (experiment.config.duration ?? 120); month++) { a = advanceMonth(a); b = advanceMonth(b) }
  if (JSON.stringify(summarize(a)) !== JSON.stringify(row.a) || JSON.stringify(summarize(b)) !== JSON.stringify(row.b)) throw new Error('再実行結果が元の組と一致しません。モデルと条件を確認してください。')
  return { a, b }
}
