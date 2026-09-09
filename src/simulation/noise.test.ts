import { expect, it } from 'vitest'
import { createOrganization } from './initialize'
import { measurePerformance } from './month'
it('measurement error changes observations without changing real output or payroll', () => {
  const org = createOrganization()
  const clean = measurePerformance(org, 4)
  const noisy = measurePerformance({ ...org, config: { ...org.config, performanceNoise: 50 } }, 4)
  expect(noisy.grossOutput).toBe(clean.grossOutput)
  expect(noisy.payroll).toBe(clean.payroll)
  expect(noisy.observations.map((item) => item.score)).not.toEqual(clean.observations.map((item) => item.score))
  for (const item of clean.observations) expect(item.score).toBeCloseTo(item.rawScore!)
})
it('work luck affects real outputs, is reproducible, and uses different monthly draws', () => {
  const org = createOrganization({ seed: 'peter-001', correlation: .5, workLuck: 40 })
  expect(measurePerformance(org, 1)).toEqual(measurePerformance(org, 1))
  expect(measurePerformance(org, 1).grossOutput).not.toBe(measurePerformance(org, 2).grossOutput)
  expect(() => createOrganization({ ...org.config, performanceNoise: NaN })).toThrow()
})
