import { DEFAULT_CONFIG, type OrganizationConfig } from '../domain/organization'
import type { Policy } from '../domain/policy'
import type { SimulationState } from '../domain/simulation'
import { finishMarketTurn } from './market'
import { generateExternalDepartures, resolveTurn } from './turn'

export const CHANNEL_TURNS = 40
export const REPLICATES = 64
export const MOBILITY = [0, .0025, .005, .01, .02, .05, .15]
export const SERIES = [
  { correlation: .5, mobilityBasis: 'rank', label: '順位・ρ 0.5' },
  { correlation: 0, mobilityBasis: 'rank', label: '順位・ρ 0' },
  { correlation: .5, mobilityBasis: 'score', label: '得点・ρ 0.5' },
  { correlation: 1, mobilityBasis: 'rank', label: '順位・ρ 1' },
] as const

export function channelConfig(series: number, mobilityRate: number, replicate: number): OrganizationConfig {
  const { correlation, mobilityBasis } = SERIES[series]!
  return { ...DEFAULT_CONFIG, duration: CHANNEL_TURNS, seed: `channels-${replicate}`, correlation, mobilityBasis, mobilityRate, transferHiring: 'current' }
}

// Only the prospect calculation receives the counterfactual rule. Restore the
// real promotion rule before the next quarter. Never serialize hybrid worlds.
export function advanceWithOutlook(state: SimulationState, outlook: Policy): SimulationState {
  if (!state.rivals?.length || state.organization.config.transferHiring === 'linked') {
    throw new Error('転職判断だけを変えるには、現職能力で転入者を選ぶ市場が必要です。')
  }
  const { rivals, ...own } = state
  const resolved = [own, ...rivals.map(r => r.simulation)].map(s => resolveTurn(s, generateExternalDepartures(s)))
  resolved[0] = { ...resolved[0]!, policy: outlook }
  return { ...finishMarketTurn(resolved, rivals), policy: state.policy }
}

export function contrasts([y00, y01, y10, y11]: readonly [number, number, number, number]) {
  return { total: y11 - y00, selection: y10 - y00, outlook: y01 - y00, interaction: (y11 - y10) - (y01 - y00) }
}

export function summarize(values: number[]) {
  const n = values.length
  if (n < 2 || !values.every(Number.isFinite)) throw new RangeError('対応差が不足しています。')
  const mean = values.reduce((s, x) => s + x, 0) / n
  const se = Math.sqrt(values.reduce((s, x) => s + (x - mean) ** 2, 0) / (n * (n - 1)))
  const wins = values.filter(v => v > 1e-8).length, losses = values.filter(v => v < -1e-8).length
  return { mean, se, low: mean - 1.96 * se, high: mean + 1.96 * se, wins, losses, draws: n - wins - losses }
}
