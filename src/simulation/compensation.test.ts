import { expect, it } from 'vitest'
import { createSimulation, resolveMonth } from './month'
it('performance rewards are paid from observed scores and lower net output at unchanged output', () => {
  const base = resolveMonth(createSimulation(), [])
  const rewarded = resolveMonth(createSimulation(undefined, { promotion: 'performance', performanceBonus: .5 }), [])
  expect(rewarded.totals.grossOutput).toBe(base.totals.grossOutput)
  const report = rewarded.reports[0]!
  const payment = report.compensation.find((item) => item.employeeId === 'E012')!
  const observed = report.observations.find((item) => item.employeeId === 'E012')!.score
  expect(payment.performancePay).toBeCloseTo(20 * .5 * observed / 100)
  expect(rewarded.totals.netOutput).toBeCloseTo(base.totals.netOutput - rewarded.totals.bonusPay)
  expect(rewarded.organization.employees[11]!.satisfaction).toBeGreaterThan(base.organization.employees[11]!.satisfaction!)
  expect(resolveMonth(createSimulation(undefined, { promotion: 'performance', performanceBonus: 0 }), []).totals).toEqual(base.totals)
})
