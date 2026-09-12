import { keyedUniform } from './random'
export const ANALYSIS_SEED = 'peter-bootstrap-v1'
export const RESAMPLES = 1000
export const DRAW_TOLERANCE = 1e-6
export function pairedStatistics(differences: readonly number[]) {
  if (!differences.length) return null
  const mean = differences.reduce((s, v) => s + v, 0) / differences.length
  const means = Array.from({ length: RESAMPLES }, (_, resample) => {
    let total = 0
    for (let draw = 0; draw < differences.length; draw++) total += differences[Math.floor(keyedUniform(ANALYSIS_SEED, resample, draw) * differences.length)]!
    return total / differences.length
  }).sort((a, b) => a - b)
  const quantile = (q: number) => { const index = (means.length - 1) * q; const lower = Math.floor(index); return means[lower]! + (means[Math.ceil(index)]! - means[lower]!) * (index - lower) }
  return { n: differences.length, mean, low: quantile(.025), high: quantile(.975), wins: differences.filter((d) => d > DRAW_TOLERANCE).length, draws: differences.filter((d) => Math.abs(d) <= DRAW_TOLERANCE).length, losses: differences.filter((d) => d < -DRAW_TOLERANCE).length, min: Math.min(...differences), max: Math.max(...differences) }
}
