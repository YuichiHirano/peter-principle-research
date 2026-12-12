import { expect, it } from 'vitest'
import { advanceTurn, createSimulation } from '../simulation/turn'
import { branchCompany } from '../simulation/branch'
import { checkpoint, importFile, snapshotFile } from './files'
import { conditions } from './share'
it('restores snapshot and rejects corrupt seats, abilities and costs before applying', () => {
  let original = createSimulation(); for (let i = 0; i < 5; i++) original = advanceTurn(original)
  const pair = branchCompany(original, { promotion: 'aptitude' })
  const file = snapshotFile('検証', pair.a, pair.b, { turn: 5, source: 'A', outputAtBranch: original.totals.grossOutput })
  const restored = importFile(JSON.stringify(file)); expect(advanceTurn(restored.b)).toEqual(advanceTurn(pair.b))
  const corrupt = JSON.parse(JSON.stringify(file)); corrupt.checkpoint.a.organization.teams[0].managerId = 'unknown'
  expect(() => importFile(JSON.stringify(corrupt))).toThrow('社員・席')
  corrupt.checkpoint = JSON.parse(JSON.stringify(file.checkpoint)); corrupt.checkpoint.a.organization.employees[0].abilities.manager = 1000
  expect(() => importFile(JSON.stringify(corrupt))).toThrow('一致')
  const rivalCorrupt = JSON.parse(JSON.stringify(file)); rivalCorrupt.checkpoint.a.rivals[0].simulation.organization.employees[0].abilities.contributor = 1000
  expect(() => importFile(JSON.stringify(rivalCorrupt))).toThrow('他社')
  expect(() => importFile('x'.repeat(8 * 1024 * 1024 + 1))).toThrow('8MiB')
  expect(importFile(JSON.stringify(conditions({ config: original.organization.config, policyA: original.policy, policyB: original.policy }))).a.turn).toBe(0)
})

it('validates old generated names but returns numbered labels after replay', () => {
  let state = createSimulation()
  for (let turn = 0; turn < 3; turn++) state = advanceTurn(state)
  const file = snapshotFile('以前の中断状態', state, state)
  file.checkpoint = { a: checkpoint(state, true), b: checkpoint(state, true) }
  const saved = JSON.stringify(file)
  expect(saved).not.toContain('human-')
  const restored = importFile(saved)
  expect(restored.a).toEqual(state)
  expect(restored.a.organization.employees.every(p => p.name.startsWith('human-'))).toBe(true)
  expect(() => importFile(saved.replace(/"name":"[^"]+"/g, '"name":"changed"'))).toThrow('一致')
})
