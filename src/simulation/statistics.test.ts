import { expect, it } from 'vitest'
import { pairedStatistics } from './statistics'
it('bootstraps paired differences reproducibly, separating ties and uncertainty', () => {
  expect(pairedStatistics([])).toBeNull()
  expect(pairedStatistics([0, 0, 0])).toMatchObject({ mean: 0, low: 0, high: 0, draws: 3, wins: 0, losses: 0 })
  const values = [-2, 0, 4, 6]
  expect(pairedStatistics(values)).toEqual(pairedStatistics(values))
  expect(pairedStatistics(values)).toMatchObject({ mean: 2, wins: 2, draws: 1, losses: 1, min: -2, max: 6 })
  expect(pairedStatistics(values)!.low).toBeLessThan(2)
  expect(pairedStatistics(values)!.high).toBeGreaterThan(2)
})
