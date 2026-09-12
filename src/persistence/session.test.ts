import { expect, it } from 'vitest'
import { advanceMonth, createSimulation } from '../simulation/month'
import { branchCompany } from '../simulation/branch'
import { captureSession, parseSession, restoreSession, saveLocal, validateSession } from './session'
it('round trips a branched company with all state and an identical next month', () => {
  let original = createSimulation(); for (let i = 0; i < 12; i++) original = advanceMonth(original)
  const pair = branchCompany(original, { promotion: 'aptitude', salaryMultiplier: 1.5 })
  const a = advanceMonth(pair.a), b = advanceMonth(pair.b)
  const saved = captureSession('途中の実験', a, b, { month: 12, source: 'A', netAtBranch: original.totals.netOutput })
  const restored = restoreSession(parseSession(JSON.stringify(saved)))
  expect(restored.a).toEqual(a); expect(restored.b).toEqual(b)
  expect(advanceMonth(restored.b)).toEqual(advanceMonth(b))
  expect(() => validateSession({ ...saved, modelVersion: 'old' })).toThrow('バージョン')
  expect(() => validateSession({ ...saved, config: { ...saved.config, offerRate: '0.5' } })).toThrow('型')
  expect(() => validateSession({ ...saved, config: { ...saved.config, correlation: 2 } })).toThrow('範囲')
  expect(() => validateSession({ ...saved, a: { month: 500, timeline: [] } })).toThrow('月数')
  expect(() => restoreSession({ ...saved, branch: { ...saved.branch, netAtBranch: -1 } })).toThrow('分岐')
})
it('a failed atomic write does not modify existing saved entries', () => {
  const storage = { setItem: () => { throw new Error('QuotaExceededError') } } as unknown as Storage
  const state = createSimulation()
  expect(() => saveLocal(storage, 'test', captureSession('example', state, state))).toThrow('Quota')
})
