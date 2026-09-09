import { expect, it } from 'vitest'
import { createSimulation, resolveMonth } from './month'
it('lottery is reproducible and selects only eligible surviving candidates', () => {
  const state = createSimulation(undefined, { promotion: 'random' })
  const departures = [{ kind: 'natural-departure' as const, employeeId: 'E003' }]
  const next = resolveMonth(state, departures)
  expect(resolveMonth(state, departures)).toEqual(next)
  const event = next.reports[0]!.events.find((item) => item.kind === 'promotion')!
  expect(event.kind).toBe('promotion')
  if (event.kind === 'promotion') {
    expect(state.organization.employees.find((item) => item.id === event.employee.id)?.role).toBe('contributor')
    expect(event.candidateCount).toBe(100)
    expect(event.rule).toBe('random')
  }
})
