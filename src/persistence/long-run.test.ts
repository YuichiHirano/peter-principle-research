import { expect, it } from 'vitest'
import { createOrganization } from '../simulation/initialize'
import { advanceTurn, createSimulation } from '../simulation/turn'
import { branchCompany } from '../simulation/branch'
import { importFile, MAX_FILE_BYTES, snapshotFile } from './files'
it('keeps a 20-year changing organization portable with fixed abilities and intercompany transfers', () => {
  let state = createSimulation(createOrganization({ seed: 'long-portability', correlation: 0, duration: 80, performanceNoise: 50, aptitudeNoise: 50, workLuck: 50, mobilityRate: 1 }), { promotion: 'mixed', evaluationWindow: 12 })
  for (let i = 0; i < 40; i++) state = advanceTurn(state)
  const point = { turn: 40, source: 'A' as const, outputAtBranch: state.totals.grossOutput }
  let { a, b } = branchCompany(state, { ...state.policy, promotion: 'aptitude' })
  for (let i = 40; i < 80; i++) { a = advanceTurn(a); b = advanceTurn(b) }
  const text = JSON.stringify(snapshotFile('20年の持ち出し', a, b, point))
  expect(new TextEncoder().encode(text).length).toBeLessThan(MAX_FILE_BYTES)
  const restored = importFile(text)
  expect(restored.a).toEqual(a); expect(restored.b).toEqual(b)
  expect(a.reports).toHaveLength(80)
  expect(Number.isFinite(b.totals.grossOutput)).toBe(true)
}, 60000)
