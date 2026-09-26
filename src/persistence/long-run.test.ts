import { expect, it } from 'vitest'
import { createOrganization } from '../simulation/initialize'
import { advanceMonth, createSimulation } from '../simulation/month'
import { branchCompany } from '../simulation/branch'
import { importFile, MAX_FILE_BYTES, snapshotFile } from './files'
it('keeps a 20-year changing organization portable with fixed abilities and intercompany transfers', () => {
  let state = createSimulation(createOrganization({ seed: 'long-portability', correlation: 0, duration: 240, performanceNoise: 50, aptitudeNoise: 50, workLuck: 50, mobilityRate: 1 }), { promotion: 'mixed', evaluationWindow: 12 })
  for (let i = 0; i < 120; i++) state = advanceMonth(state)
  const point = { month: 120, source: 'A' as const, outputAtBranch: state.totals.grossOutput }
  let { a, b } = branchCompany(state, { ...state.policy, promotion: 'aptitude' })
  for (let i = 120; i < 240; i++) { a = advanceMonth(a); b = advanceMonth(b) }
  const text = JSON.stringify(snapshotFile('20年の持ち出し', a, b, point))
  expect(new TextEncoder().encode(text).length).toBeLessThan(MAX_FILE_BYTES)
  const restored = importFile(text)
  expect(restored.a).toEqual(a); expect(restored.b).toEqual(b)
  expect(a.reports).toHaveLength(240)
  expect(Number.isFinite(b.totals.grossOutput)).toBe(true)
}, 60000)
