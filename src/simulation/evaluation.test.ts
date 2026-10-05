import { expect, it } from 'vitest'
import { aggregatePerformance } from './evaluation'
import { createSimulation, resolveTurn } from './turn'
it('uses only observed same-role turns and never fills missing experience with zero', () => {
  const current = { employeeId: 'E012', role: 'contributor' as const, score: 90 }
  const report = resolveTurn(createSimulation(), []).reports[0]!
  const reports = [ { ...report, observations: [{ ...current, score: 30 }] }, { ...report, observations: [{ ...current, role: 'manager' as const, score: 100 }] } ]
  expect(aggregatePerformance(reports, current, 1)).toEqual({ performance: 90, observedTurns: 1 })
  expect(aggregatePerformance(reports, current, 3)).toEqual({ performance: 60, observedTurns: 2 })
  expect(aggregatePerformance([], current, 12)).toEqual({ performance: 90, observedTurns: 1 })
})
it('selection records the same rolling mean used to select the winner', () => {
  let state = createSimulation(undefined, { promotion: 'performance', evaluationWindow: 4 })
  state = resolveTurn(state, [])
  state = resolveTurn(state, [])
  const next = resolveTurn(state, [{ kind: 'natural-departure', employeeId: 'E003' }])
  const promotion = next.reports[2]!.events.find((item) => item.kind === 'promotion')!
  if (promotion.kind !== 'promotion') throw Error('missing promotion')
  expect(promotion.evaluationWindow).toBe(4)
  const candidate = promotion.candidates.find((person) => person.employeeId === promotion.employee.id)!
  const current = next.reports[2]!.observations.find((person) => person.employeeId === candidate.employeeId)!
  expect(candidate.performance).toBe(aggregatePerformance(state.reports, current, 3).performance)
  expect(candidate.observedTurns).toBe(3)
})
it('promotion evidence remains unchanged after later turns and policy changes', () => {
  const original = resolveTurn(createSimulation(), [{ kind: 'natural-departure', employeeId: 'E003' }])
  const snapshot = JSON.stringify(original.reports[0]!.events)
  let later = { ...original, policy: { promotion: 'aptitude' as const, evaluationWindow: 12 as const } }
  for (let turn = 0; turn < 4; turn++) later = { ...resolveTurn(later, []), policy: later.policy }
  expect(JSON.stringify(later.reports[0]!.events)).toBe(snapshot)
})
