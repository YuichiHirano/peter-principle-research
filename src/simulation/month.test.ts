import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG, MODEL_VERSION, type Employee, type Organization, type Role } from '../domain/organization'
import type { SimulationState } from '../domain/simulation'
import { advanceMonth, createSimulation, getPositions, measurePerformance, resolveMonth, selectPromotionCandidate } from './month'

function person(id: string, role: Role, abilities: [number, number, number], teamId: string | null = 'T01'): Employee {
  return { id, name: id, role, teamId, abilities: { contributor: abilities[0], manager: abilities[1], executive: abilities[2] } }
}

function smallCompany(): Organization {
  return {
    modelVersion: MODEL_VERSION, config: DEFAULT_CONFIG,
    employees: [person('X01', 'executive', [10, 10, 50], null), person('M01', 'manager', [10, 50, 10]),
      person('C01', 'contributor', [80, 10, 20]), person('C02', 'contributor', [20, 90, 90])],
    teams: [{ id: 'T01', name: 'チーム01', managerId: 'M01', memberIds: ['C01', 'C02'] }],
  }
}

function assertConsistency(state: SimulationState) {
  const positions = getPositions(state.organization)
  const people = state.organization.employees
  const occupied = positions.filter((position) => position.employeeId)
  expect(occupied).toHaveLength(people.length)
  expect(new Set(occupied.map((position) => position.employeeId)).size).toBe(people.length)
  for (const employee of people) {
    const position = occupied.find((slot) => slot.employeeId === employee.id)!
    expect(position.role).toBe(employee.role)
    expect(position.teamId).toBe(employee.teamId)
  }
  expect(new Set(state.pendingHires.map((hire) => hire.positionId)).size).toBe(state.pendingHires.length)
  for (const hire of state.pendingHires) {
    expect(positions.find((position) => position.id === hire.positionId)?.employeeId).toBeNull()
  }
  for (const report of state.reports) {
    const promoted = report.events.filter((event) => event.kind === 'promotion')
    expect(new Set(promoted.map((event) => event.employee.id)).size).toBe(promoted.length)
  }
}

describe('monthly simulation', () => {
  it('matches a hand-calculated company: 100 output, 135 payroll, -35 net', () => {
    const state = resolveMonth(createSimulation(smallCompany()), [])
    expect(state.month).toBe(1)
    expect(state.reports[0]!.grossOutput).toBeCloseTo(100, 10)
    expect(state.reports[0]!.payroll).toBe(135)
    expect(state.reports[0]!.hiringCost).toBe(0)
    expect(state.reports[0]!.netOutput).toBeCloseTo(-35, 10)
    expect(state.reports[0]!.events).toEqual([])
    assertConsistency(state)
  })

  it('fills the executive vacancy and then the new management vacancy by observed performance', () => {
    const initial = createSimulation(smallCompany())
    const before = structuredClone(initial)
    const next = resolveMonth(initial, [{ kind: 'natural-departure', employeeId: 'X01' }])
    const promotions = next.reports[0]!.events.filter((event) => event.kind === 'promotion')
    expect(promotions.map((event) => [event.employee.id, event.employee.role])).toEqual([['M01', 'executive'], ['C01', 'manager']])
    expect(next.organization.employees.find((employee) => employee.id === 'C01')!.abilities).toEqual({ contributor: 80, manager: 10, executive: 20 })
    expect(next.pendingHires).toEqual([{ positionId: 'T01-member-1', requestedMonth: 1, arrivalMonth: 2 }])
    expect(next.reports[0]!.grossOutput).toBeCloseTo(100, 10)
    expect(next.reports[0]!.payroll).toBe(135)
    expect(next.reports[0]!.vacancyCount).toBe(1)
    expect(initial).toEqual(before)
    assertConsistency(next)
  })

  it('hires at the following month end, charging the hire but no work or salary before arrival', () => {
    const one = resolveMonth(createSimulation(smallCompany()), [{ kind: 'natural-departure', employeeId: 'X01' }])
    const two = resolveMonth(one, [])
    const report = two.reports[1]!
    expect(report.grossOutput).toBeCloseTo(20 * 0.84 * 0.92, 10)
    expect(report.payroll).toBe(115)
    expect(report.hiringCost).toBe(40)
    expect(report.netOutput).toBeCloseTo(15.456 - 115 - 40, 10)
    const hired = report.events.find((event) => event.kind === 'hire')!
    expect(hired.employee.id).toBe('H2-T01-member-1')
    expect(hired.employee.name).not.toContain('undefined')
    expect(report.observations.some((observation) => observation.employeeId === hired.employee.id)).toBe(false)
    expect(two.pendingHires).toHaveLength(0)
    expect(two.organization.employees).toHaveLength(4)
    const three = resolveMonth(two, [])
    expect(three.reports[2]!.payroll).toBe(135)
    expect(three.reports[2]!.observations.some((observation) => observation.employeeId === hired.employee.id)).toBe(true)
    expect(three.reports[2]!.hiringCost).toBe(0)
    expect(three.totals.netOutput).toBeCloseTo(three.reports.reduce((sum, item) => sum + item.netOutput, 0), 10)
    assertConsistency(two)
    assertConsistency(three)
  })

  it('does not promote anyone twice or promote new arrivals in their arrival month', () => {
    const initial = createSimulation(smallCompany())
    const one = resolveMonth(initial, [{ kind: 'natural-departure', employeeId: 'X01' }, { kind: 'natural-departure', employeeId: 'M01' }])
    expect(one.organization.employees.find((employee) => employee.role === 'executive')).toBeUndefined()
    expect(one.organization.employees.find((employee) => employee.role === 'manager')!.id).toBe('C01')
    const two = resolveMonth(one, [])
    expect(two.organization.employees.find((employee) => employee.role === 'executive')!.id).toBe('C01')
    const arrivals = two.reports[1]!.events.filter((event) => event.kind === 'hire').map((event) => event.employee.id)
    const promoted = two.reports[1]!.events.filter((event) => event.kind === 'promotion').map((event) => event.employee.id)
    expect(arrivals.every((id) => !promoted.includes(id))).toBe(true)
    assertConsistency(one)
    assertConsistency(two)
  })

  it('survives complete staff turnover and restores workers before managers', () => {
    const initial = createSimulation(smallCompany())
    const one = resolveMonth(initial, initial.organization.employees.map((employee) => ({ kind: 'natural-departure', employeeId: employee.id })))
    expect(one.organization.employees).toHaveLength(0)
    expect(one.reports[0]!.vacancyCount).toBe(4)
    expect(one.pendingHires).toHaveLength(2)
    const two = resolveMonth(one, [])
    expect(two.reports[1]!.grossOutput).toBe(0)
    expect(two.reports[1]!.payroll).toBe(0)
    expect(two.organization.employees).toHaveLength(2)
    expect(two.reports[1]!.hiringCost).toBe(80)
    const three = resolveMonth(two, [])
    expect(three.organization.employees.filter((employee) => employee.role === 'manager')).toHaveLength(1)
    expect(three.organization.employees.filter((employee) => employee.role === 'executive')).toHaveLength(0)
    assertConsistency(three)
  })

  it('uses explicit vacancy multipliers and leaves empty contributor seats at zero output', () => {
    const original = smallCompany()
    const organization: Organization = { ...original, employees: [original.employees[2]!], teams: [{ ...original.teams[0]!, managerId: null, memberIds: ['C01', null] }] }
    expect(measurePerformance(organization).grossOutput).toBeCloseTo(80 * 0.75 * 0.85, 10)
    expect(measurePerformance(organization).payroll).toBe(20)
  })

  it('selects deterministically from observed scores and handles no candidates', () => {
    const a = { employeeId: 'A', role: 'contributor' as const, score: 50 }
    const b = { employeeId: 'B', role: 'contributor' as const, score: 50 }
    expect(selectPromotionCandidate([b, a])?.employeeId).toBe('A')
    expect(selectPromotionCandidate([])).toBeUndefined()
  })

  it('never promotes a person who left in the same month', () => {
    const state = resolveMonth(createSimulation(smallCompany()), [{ kind: 'natural-departure', employeeId: 'M01' }, { kind: 'natural-departure', employeeId: 'C01' }])
    expect(state.organization.employees.find((employee) => employee.role === 'manager')!.id).toBe('C02')
    assertConsistency(state)
  })

  it('rejects duplicate or nonexistent departure events without changing the input', () => {
    const initial = createSimulation(smallCompany())
    const before = structuredClone(initial)
    expect(() => resolveMonth(initial, [{ kind: 'natural-departure', employeeId: 'M01' }, { kind: 'natural-departure', employeeId: 'M01' }])).toThrow()
    expect(() => resolveMonth(initial, [{ kind: 'natural-departure', employeeId: 'missing' }])).toThrow()
    expect(initial).toEqual(before)
  })

  it('reproduces 120 months with stable IDs, preserved abilities and consistent accounting', () => {
    let a = createSimulation()
    let b = createSimulation()
    const abilities = new Map(a.organization.employees.map((employee) => [employee.id, employee.abilities]))
    for (let month = 1; month <= 120; month += 1) {
      a = advanceMonth(a)
      b = advanceMonth(b)
      expect(a).toEqual(b)
      assertConsistency(a)
      for (const employee of a.organization.employees) {
        if (abilities.has(employee.id)) expect(employee.abilities).toEqual(abilities.get(employee.id))
        else abilities.set(employee.id, employee.abilities)
      }
      expect(a.totals.totalCost).toBe(a.totals.payroll + a.totals.hiringCost)
      expect(a.totals.netOutput).toBeCloseTo(a.totals.grossOutput - a.totals.totalCost, 7)
    }
    expect(a.departures.length).toBeGreaterThan(0)
    expect(a.reports.some((report) => report.events.some((event) => event.kind === 'promotion'))).toBe(true)
  })
})
