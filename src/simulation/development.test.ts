import { expect, it } from 'vitest'
import { createOrganization } from './initialize'
import { createSimulation, resolveMonth } from './month'
import { developEmployee } from './development'
it('zero learning equals the fixed-ability model and learning traits persist', () => {
  const org = createOrganization(), person = org.employees[11]!
  expect(developEmployee(person, person.role, { ...org.config, growthEnabled: true, learningRate: 0 })).toBe(person)
  const grown = developEmployee(person, person.role, { ...org.config, growthEnabled: true, learningRate: 1 })
  expect(grown.abilities.contributor).toBeCloseTo(person.abilities.contributor + person.learningFactor! * (1 - person.abilities.contributor / 100))
  expect(grown.abilities.manager).toBe(person.abilities.manager)
  expect(grown.learningFactor).toBe(person.learningFactor)
  expect(developEmployee({ ...person, abilities: { ...person.abilities, contributor: 100 } }, 'contributor', { ...org.config, growthEnabled: true }).abilities.contributor).toBe(100)
})
it('a promotion learns the month-start role and historical abilities are immutable', () => {
  const state = createSimulation(createOrganization({ seed: 'growth', correlation: .5, growthEnabled: true, learningRate: 1 }))
  const next = resolveMonth(state, [{ kind: 'natural-departure', employeeId: 'E003' }])
  const event = next.reports[0]!.events.find((item) => item.kind === 'promotion')!
  if (event.kind !== 'promotion') throw Error('promotion expected')
  const before = state.organization.employees.find((item) => item.id === event.employee.id)!
  const after = next.organization.employees.find((item) => item.id === before.id)!
  expect(after.abilities.contributor).toBeGreaterThan(before.abilities.contributor)
  expect(after.abilities.manager).toBe(before.abilities.manager)
  const snapshot = JSON.stringify(next.reports[0]!.employees)
  expect(JSON.stringify(resolveMonth(next, []).reports[0]!.employees)).toBe(snapshot)
})
it('training trades current work and cost for next-role development; zero is neutral', () => {
  const org = createOrganization({ seed: 'training', correlation: .5, growthEnabled: true, learningRate: 1 })
  const baseline = resolveMonth(createSimulation(org), [])
  const zero = resolveMonth(createSimulation(org, { promotion: 'performance', trainingTime: 0 }), [])
  expect(zero.organization).toEqual(baseline.organization)
  expect(zero.totals).toEqual(baseline.totals)
  const trained = resolveMonth(createSimulation(org, { promotion: 'performance', trainingTime: .2, trainingDirection: 'next' }), [])
  expect(trained.totals.trainingCost).toBe(222)
  expect(trained.totals.grossOutput).toBeLessThan(baseline.totals.grossOutput)
  const employee = trained.organization.employees.find((person) => person.id === 'E012')!
  expect(employee.abilities.manager).toBeGreaterThan(org.employees.find((person) => person.id === employee.id)!.abilities.manager)
  expect(trained.reports[0]!.observations.find((person) => person.employeeId === employee.id)!.score).toBeLessThan(baseline.reports[0]!.observations.find((person) => person.employeeId === employee.id)!.score)
  for (const allocation of trained.reports[0]!.allocations) expect(allocation.work + allocation.training + allocation.learning + allocation.gaming).toBeCloseTo(1)
})
it('misaligned incentives can raise KPI while reducing output and genuine learning', () => {
  const original = createOrganization({ seed: 'gaming', correlation: .5, growthEnabled: true, learningRate: 1, behaviorResponse: 0, developmentAlignment: 0 })
  const org = { ...original, employees: original.employees.map((person) => ({ ...person, abilities: { contributor: 10, manager: 10, executive: 10 } })) }
  const policy = { promotion: 'performance' as const, performanceReward: 0, learningReward: 100 }
  const baseline = resolveMonth(createSimulation(org, policy), [])
  const misaligned = resolveMonth(createSimulation({ ...org, config: { ...org.config, behaviorResponse: 1 } }, policy), [])
  const aligned = resolveMonth(createSimulation({ ...org, config: { ...org.config, behaviorResponse: 1, developmentAlignment: 1 } }, policy), [])
  expect(misaligned.totals.grossOutput).toBeLessThan(baseline.totals.grossOutput)
  expect(misaligned.reports[0]!.averageKpi).toBeGreaterThan(baseline.reports[0]!.averageKpi)
  expect(misaligned.organization.employees[11]!.abilities.contributor).toBeLessThan(aligned.organization.employees[11]!.abilities.contributor)
  expect(misaligned.reports[0]!.allocations[11]!.gaming).toBeCloseTo(.4)
  expect(baseline.reports[0]!.allocations[11]!.work).toBe(1)
})
