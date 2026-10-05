import { expect, it } from 'vitest'
import { advanceTurn, createSimulation } from '../simulation/turn'
import { branchCompany } from '../simulation/branch'
import { captureSession, parseSession, restoreSession, saveLocal, validateSession } from './session'
it('round trips a branched company with all state and an identical next turn', () => {
  let original = createSimulation(); for (let i = 0; i < 12; i++) original = advanceTurn(original)
  const pair = branchCompany(original, { promotion: 'aptitude' })
  const a = advanceTurn(pair.a), b = advanceTurn(pair.b)
  const saved = captureSession('途中の実験', a, b, { turn: 12, source: 'A', outputAtBranch: original.totals.grossOutput })
  const restored = restoreSession(parseSession(JSON.stringify(saved)))
  expect(restored.a).toEqual(a); expect(restored.b).toEqual(b)
  expect(advanceTurn(restored.b)).toEqual(advanceTurn(b))
  expect(() => validateSession({ ...saved, modelVersion: 'old' })).toThrow('バージョン')
  expect(() => validateSession({ ...saved, config: { ...saved.config, mobilityRate: '0.5' } })).toThrow('型')
  expect(() => validateSession({ ...saved, config: { ...saved.config, correlation: 2 } })).toThrow('範囲')
  expect(() => validateSession({ ...saved, a: { turn: 500, timeline: [] } })).toThrow('ターン数')
  expect(() => restoreSession({ ...saved, branch: { ...saved.branch, outputAtBranch: -1 } })).toThrow('分岐')
})
it('a failed atomic write does not modify existing saved entries', () => {
  const storage = { setItem: () => { throw new Error('QuotaExceededError') } } as unknown as Storage
  const state = createSimulation()
  expect(() => saveLocal(storage, 'test', captureSession('example', state, state))).toThrow('Quota')
})
