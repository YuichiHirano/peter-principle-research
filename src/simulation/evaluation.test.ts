import { expect, it } from 'vitest'
import { aggregatePerformance } from './evaluation'
import { createSimulation, resolveMonth } from './month'
it('uses only observed same-role months and never fills missing experience with zero', () => {
  const current = { employeeId: 'E012', role: 'contributor' as const, score: 90 }
  const report = resolveMonth(createSimulation(), []).reports[0]!
  const reports = [ { ...report, observations: [{ ...current, score: 30 }] }, { ...report, observations: [{ ...current, role: 'manager' as const, score: 100 }] } ]
  expect(aggregatePerformance(reports, current, 1)).toEqual({ performance: 90, observedMonths: 1 })
  expect(aggregatePerformance(reports, current, 3)).toEqual({ performance: 60, observedMonths: 2 })
  expect(aggregatePerformance([], current, 12)).toEqual({ performance: 90, observedMonths: 1 })
})
it('selection records the same rolling mean used to select the winner', () => {
  let state = createSimulation(undefined, { promotion: 'performance', evaluationWindow: 3 })
  state = resolveMonth(state, [])
  state = resolveMonth(state, [])
  const next = resolveMonth(state, [{ kind: 'natural-departure', employeeId: 'E003' }])
  const promotion = next.reports[2]!.events.find((item) => item.kind === 'promotion')!
  if (promotion.kind !== 'promotion') throw Error('missing promotion')
  expect(promotion.evaluationWindow).toBe(3)
  const candidate = promotion.candidates.find((person) => person.employeeId === promotion.employee.id)!
  const current = next.reports[2]!.observations.find((person) => person.employeeId === candidate.employeeId)!
  expect(candidate.performance).toBe(aggregatePerformance(state.reports, current, 3).performance)
  expect(candidate.observedMonths).toBe(3)
})
