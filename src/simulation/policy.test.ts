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
it('aptitude assessments change selection, preserve output, and cost one per candidate', () => {
  const original = createSimulation().organization
  const organization = { ...original, employees: original.employees.map((employee) => employee.role !== 'contributor' ? employee : { ...employee, abilities: { contributor: employee.id === 'E012' ? 100 : 10, manager: employee.id === 'E013' ? 100 : 0, executive: 0 } }) }
  const departures = [{ kind: 'natural-departure' as const, employeeId: 'E003' }]
  const performance = resolveMonth(createSimulation(organization), departures)
  const aptitude = resolveMonth(createSimulation(organization, { promotion: 'aptitude' }), departures)
  const event = (state: typeof performance) => state.reports[0]!.events.find((item) => item.kind === 'promotion')!
  expect(event(performance)).toMatchObject({ employee: { id: 'E012' } })
  expect(event(aptitude)).toMatchObject({ employee: { id: 'E013' } })
  expect(aptitude.reports[0]!.grossOutput).toBe(performance.reports[0]!.grossOutput)
  expect(aptitude.reports[0]!.assessmentCost).toBe(100)
  expect(aptitude.totals.netOutput).toBeCloseTo(performance.totals.netOutput - 100)
  const promotion = event(aptitude)
  if (promotion.kind === 'promotion') for (const candidate of promotion.candidates) {
    expect(candidate).not.toHaveProperty('abilities')
    expect(candidate.estimatedAptitude).toBeGreaterThanOrEqual(0)
    expect(candidate.estimatedAptitude).toBeLessThanOrEqual(100)
  }
})
it('mixed endpoints equal single policies and zero weights are rejected without costs', () => {
  const departures = [{ kind: 'natural-departure' as const, employeeId: 'E003' }]
  for (const rule of ['performance', 'aptitude'] as const) {
    const standalone = resolveMonth(createSimulation(undefined, { promotion: rule }), departures)
    const mixed = resolveMonth(createSimulation(undefined, { promotion: 'mixed', performanceWeight: rule === 'performance' ? 100 : 0, aptitudeWeight: rule === 'aptitude' ? 100 : 0 }), departures)
    expect(mixed.organization).toEqual(standalone.organization)
    expect(mixed.totals).toEqual(standalone.totals)
  }
  expect(() => createSimulation(undefined, { promotion: 'mixed', performanceWeight: 0, aptitudeWeight: 0 })).toThrow('合計')
})
