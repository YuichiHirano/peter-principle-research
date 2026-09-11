import { expect, it } from 'vitest'
import { createOrganization } from './initialize'
import { advanceMonth, createSimulation, resolveMonth } from './month'
import { marketOffers } from './market'
it('no offers means no voluntary turnover, and generous markets create staffing costs', () => {
  expect(marketOffers(createOrganization(), 1)).toEqual([])
  const org = createOrganization({ seed: 'offers', correlation: .5, offerRate: 1, marketPay: 3, switchingCost: 0, marketNoise: 0 })
  const state = createSimulation(org)
  const next = resolveMonth(state, [])
  expect(next.reports[0]!.voluntaryDepartures).toBeGreaterThan(0)
  expect(next.reports[0]!.naturalDepartures).toBe(0)
  expect(next.pendingHires.length).toBeGreaterThan(0)
  expect(resolveMonth(next, []).totals.hiringCost).toBeGreaterThan(0)
  expect(resolveMonth(state, [])).toEqual(next)
  expect(next.reports[0]!.offers[0]!.marketScore).toBe(org.employees.find((person) => person.id === next.reports[0]!.offers[0]!.employeeId)!.abilities[next.reports[0]!.offers[0]!.role])
})
it('natural and voluntary departures do not double count the same employee', () => {
  let state = createSimulation(createOrganization({ seed: 'no-double-leaving', correlation: .5, offerRate: .8, marketPay: 2, switchingCost: 0 }))
  for (let month=0;month<12;month++) {
    state = advanceMonth(state)
    const report = state.reports.at(-1)!
    const departures = report.events.filter((event) => event.kind === 'departure')
    expect(new Set(departures.map((event) => event.employee.id)).size).toBe(departures.length)
    expect(report.voluntaryDepartures + report.naturalDepartures).toBe(departures.length)
    expect(report.highAbilityDepartures).toBeLessThanOrEqual(report.voluntaryDepartures)
  }
})
