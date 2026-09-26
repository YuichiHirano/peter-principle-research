import { expect, it } from 'vitest'
import { createSimulation, advanceMonth } from './month'
import { industrySeries, rankIndustry } from './industry'
it('tracks all companies in a single market without duplicate employee identities', () => {
  let state = createSimulation()
  const initial = state.rivals!.map((r) => r.simulation.organization.employees.map((p) => p.abilities))
  for (const people of initial) expect(people).toEqual(state.organization.employees.map((p) => p.abilities))
  for (let m = 0; m < 18; m++) state = advanceMonth(state)
  const companies = [state, ...state.rivals!.map((r) => r.simulation)]
  const ids = companies.flatMap((c) => c.organization.employees.map((p) => p.id))
  expect(new Set(ids).size).toBe(ids.length)
  expect(state.rivals!.every((r) => r.history.length === 19 && r.simulation.month === 18 && r.simulation.reports.length === 12)).toBe(true)
  const series = industrySeries(state)
  expect(series).toHaveLength(5)
  expect(rankIndustry(series, 'output', 18)).toHaveLength(5)
  for (const c of companies) expect(series.find((s) => s.id === c.companyId)!.history.at(-1)!.output).toBe(c.totals.grossOutput)
})
