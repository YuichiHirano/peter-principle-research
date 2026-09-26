import test from 'node:test'
import assert from 'node:assert/strict'
import { percentile, design, trajectory, undervalued, type Condition } from './engine'
import { createOrganization } from '../../../src/simulation/initialize'
import { createSimulation, advanceMonth } from '../../../src/simulation/month'

const base: Condition = { id: 'test', rho: .5, noise: 0, policy: 'performance', exit: false, threshold: 0, window: 1, stages: [1] }
test('midranks use higher percentile for better ability and average ties', () => {
  assert.equal(percentile([20, 30, 80], 80), 100 * 2.5 / 3)
  assert.equal(percentile([80, 80, 90], 80), 100 / 3)
  assert.equal(percentile([5, 5, 5], 5), 50)
})
test('design deduplicates shared controls and stage2/3 always promote by evaluated performance', () => {
  const cells = design(); assert.equal(cells.length, 60)
  assert.equal(new Set(cells.map((x) => x.id)).size, cells.length)
  assert.ok(cells.filter((x) => x.stages.some((s) => s > 1)).every((x) => x.policy === 'performance'))
})
test('zero error creates no perception-based exit, including accumulated evaluation', () => {
  let state = createSimulation(createOrganization({ seed: 'rank-zero', correlation: .5, performanceNoise: 0 }), { promotion: 'performance', evaluationWindow: 12 }, 'own', false)
  for (let i = 0; i < 30; i++) { assert.equal(undervalued(state, { ...base, exit: true, window: 12 }).length, 0); state = advanceMonth(state) }
})
test('no exit trajectory matches the existing single-company engine', () => {
  const rows = trajectory(base, 7)
  let state = createSimulation(createOrganization({ seed: 'peter-staged-fixed-v1-7', correlation: .5, duration: 240, workLuck: 0, performanceNoise: 0, aptitudeNoise: 0, mobilityRate: 0 }), { promotion: 'performance', evaluationWindow: 1 }, 'own', false)
  for (let m = 1; m <= 240; m++) state = advanceMonth(state)
  const last = rows.at(-1)!
  assert.equal(last.teamOutput, state.totals.grossOutput)
  assert.deepEqual(last.people, state.organization.employees.map((p) => [p.abilities.contributor, p.abilities.manager, p.abilities.executive, ['contributor','manager','executive'].indexOf(p.role)]))
})
test('positive-error exits occur and history compaction preserves decisions', () => {
  const cell = { ...base, noise: 15, exit: true, window: 12 as const, threshold: 10 }
  const compact = trajectory(cell, 3)
  assert.deepEqual(compact, trajectory(cell, 3, false))
  assert.ok(Number(compact.at(-1)!.outgoing) > 0)
  assert.ok(compact.every((row) => Number(row.headcount) <= 111))
})
