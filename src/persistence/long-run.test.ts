import { expect, it } from 'vitest'
import { createOrganization } from '../simulation/initialize'
import { advanceMonth, createSimulation } from '../simulation/month'
import { branchCompany } from '../simulation/branch'
import { importFile, MAX_FILE_BYTES, snapshotFile } from './files'
it('keeps a 20-year changing organization portable with growth, incentives and turnover', () => {
  let state = createSimulation(createOrganization({ seed: 'long-portability', correlation: 0, duration: 240, growthEnabled: true, learningRate: 5, learningVariation: 1, behaviorResponse: 1, developmentAlignment: .2, performanceNoise: 50, aptitudeNoise: 50, workLuck: 50, offerRate: 1, marketPay: 3, switchingCost: 0 }), { promotion: 'mixed', growthWeight: 100, evaluationWindow: 12, trainingTime: .5, trainingTarget: 'candidates', trainingDirection: 'next', learningReward: 100, specialistEnabled: true, specialistThreshold: 0, specialistPremium: 1 })
  for (let i = 0; i < 120; i++) state = advanceMonth(state)
  const point = { month: 120, source: 'A' as const, netAtBranch: state.totals.netOutput }
  let { a, b } = branchCompany(state, { ...state.policy, salaryMultiplier: 3 })
  for (let i = 120; i < 240; i++) { a = advanceMonth(a); b = advanceMonth(b) }
  const text = JSON.stringify(snapshotFile('20年の持ち出し', a, b, point))
  expect(new TextEncoder().encode(text).length).toBeLessThan(MAX_FILE_BYTES)
  const restored = importFile(text)
  expect(restored.a).toEqual(a); expect(restored.b).toEqual(b)
  expect(a.reports).toHaveLength(240)
  expect(Number.isFinite(b.totals.netOutput)).toBe(true)
}, 10000)
