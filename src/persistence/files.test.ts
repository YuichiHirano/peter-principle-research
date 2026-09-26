import { expect, it } from 'vitest'
import { advanceMonth, createSimulation } from '../simulation/month'
import { branchCompany } from '../simulation/branch'
import { importFile, snapshotFile } from './files'
import { conditions } from './share'
it('restores snapshot and rejects corrupt seats, abilities and costs before applying', () => {
  let original = createSimulation(); for (let i = 0; i < 5; i++) original = advanceMonth(original)
  const pair = branchCompany(original, { promotion: 'aptitude' })
  const file = snapshotFile('検証', pair.a, pair.b, { month: 5, source: 'A', outputAtBranch: original.totals.grossOutput })
  const restored = importFile(JSON.stringify(file)); expect(advanceMonth(restored.b)).toEqual(advanceMonth(pair.b))
  const corrupt = JSON.parse(JSON.stringify(file)); corrupt.checkpoint.a.organization.teams[0].managerId = 'unknown'
  expect(() => importFile(JSON.stringify(corrupt))).toThrow('社員・席')
  corrupt.checkpoint = JSON.parse(JSON.stringify(file.checkpoint)); corrupt.checkpoint.a.organization.employees[0].abilities.manager = 1000
  expect(() => importFile(JSON.stringify(corrupt))).toThrow('一致')
  const rivalCorrupt = JSON.parse(JSON.stringify(file)); rivalCorrupt.checkpoint.a.rivals[0].simulation.organization.employees[0].abilities.contributor = 1000
  expect(() => importFile(JSON.stringify(rivalCorrupt))).toThrow('他社')
  expect(() => importFile('x'.repeat(8 * 1024 * 1024 + 1))).toThrow('8MiB')
  expect(importFile(JSON.stringify(conditions({ config: original.organization.config, policyA: original.policy, policyB: original.policy }))).a.month).toBe(0)
})
