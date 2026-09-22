import { expect, it } from 'vitest'
import { MODEL_VERSION } from '../domain/organization'
import { advanceMonth, createSimulation } from '../simulation/month'
import { conditions, validateConditions } from './share'
import { captureSession, restoreSession } from './session'
import { importFile, snapshotFile } from './files'

it('migrates inactive legacy settings and refuses active training without altering the input', () => {
  const state = createSimulation()
  const source = { ...conditions({ config: state.organization.config, policyA: { promotion: 'performance' }, policyB: state.policy }), modelVersion: '1.0.0', policyA: { promotion: 'performance', trainingTime: 0, trainingTarget: 'candidates', trainingDirection: 'next' } }
  const before = JSON.stringify(source)
  const migrated = validateConditions(source)
  expect(migrated.modelVersion).toBe(MODEL_VERSION)
  expect(migrated.policyA).toEqual({ promotion: 'performance' })
  expect(JSON.stringify(source)).toBe(before)
  for (const trainingTime of [.2, -1, null, '0']) {
    expect(() => validateConditions({ ...source, policyA: { ...source.policyA, trainingTime } })).toThrow('旧版の保存')
  }
  expect(() => validateConditions({ ...source, modelVersion: MODEL_VERSION })).toThrow('未対応の項目')
  const saved = { ...captureSession('legacy', state, state), modelVersion: '1.0.0' }
  const activeHistory = { month: 1, timeline: [{ month: 0, policy: { promotion: 'performance', trainingTime: .2 } }, { month: 1, policy: state.policy }] }
  expect(() => restoreSession({ ...saved, a: activeHistory, b: activeHistory })).toThrow('旧版の保存')
})

it('migrates old zero-cost snapshots, preserves the next month and still detects corrupted state', () => {
  const state = advanceMonth(createSimulation())
  const file = snapshotFile('legacy', state, state)
  file.modelVersion = file.session.modelVersion = '1.0.0'
  for (const company of ['a', 'b'] as const) {
    file.checkpoint[company] = { ...file.checkpoint[company], organization: { ...state.organization, modelVersion: '1.0.0' } }
    Object.assign(file.checkpoint[company].totals, { trainingCost: 0 })
    Object.assign(file.checkpoint[company].policy, { trainingTime: 0, trainingDirection: 'next' })
  }
  const restored = importFile(JSON.stringify(file))
  const expected = advanceMonth(createSimulation())
  expect(advanceMonth(restored.a)).toEqual(advanceMonth(expected))
  Object.assign(file.checkpoint.a.totals, { trainingCost: 100 })
  expect(() => importFile(JSON.stringify(file))).toThrow('費用・モデル版')
  Object.assign(file.checkpoint.a.totals, { trainingCost: 0, totalCost: -1 })
  expect(() => importFile(JSON.stringify(file))).toThrow('一致')
})
