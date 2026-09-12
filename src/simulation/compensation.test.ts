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
it('specialist certification preserves seats and roles, costs from next month, and never double-promotes', () => {
  const policy = { promotion: 'performance' as const, specialistEnabled: true, specialistThreshold: 0, specialistPremium: .3 }
  const first = resolveMonth(createSimulation(undefined, policy), [{ kind: 'natural-departure', employeeId: 'E003' }])
  const events = first.reports[0]!.events
  const promoted = events.filter((event) => event.kind === 'promotion').map((event) => event.employee.id)
  const specialists = events.filter((event) => event.kind === 'specialist')
  expect(specialists.length).toBe(99)
  expect(specialists.some((event) => promoted.includes(event.employee.id))).toBe(false)
  expect(first.organization.employees.filter((person) => person.role === 'manager').length).toBe(10)
  expect(first.totals.specialistPay).toBe(0)
  const second = resolveMonth(first, [])
  expect(second.reports[1]!.specialistPay).toBeCloseTo(99 * 20 * .3)
  const declined = first.organization.employees.filter((person) => person.specialist && person.preferences!.specialty > person.preferences!.promotion).map((person) => person.id)
  const afterVacancy = resolveMonth(first, [{ kind: 'natural-departure', employeeId: 'E004' }])
  const promotion = afterVacancy.reports[1]!.events.find((event) => event.kind === 'promotion')!
  if (promotion.kind === 'promotion') expect(promotion.candidates.some((candidate) => declined.includes(candidate.employeeId))).toBe(false)
})
