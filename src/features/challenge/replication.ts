import type { OrganizationConfig } from '../../domain/organization'
import { ANCHORS, opening, period, ROUNDS } from './engine'

export const CHECKS = 16
export interface Schedule { config: OrganizationConfig; weights: number[] }
export function replicate({ config, weights }: Schedule, index: number) {
  if (weights.length !== ROUNDS) throw new Error('全5回の判断が必要です。')
  const seed = `challenge-check-v1-${index}`
  const start = opening({ ...config, seed })
  const player = weights.reduce((s,w) => period(s,w), start.player).totals.grossOutput
  const fixed = ANCHORS.map((w,i) => weights.every(v => v === w) ? player :
    weights.reduce(s => period(s,w), start.fixed[i]!).totals.grossOutput)
  return { seed, player, fixed }
}
export type Trial = ReturnType<typeof replicate>
