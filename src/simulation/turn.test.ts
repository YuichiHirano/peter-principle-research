import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG, MODEL_VERSION, type Employee, type Organization, type Role } from '../domain/organization'
import type { SimulationState } from '../domain/simulation'
import { advanceTurn, createSimulation, getPositions, measurePerformance, resolveTurn, selectPromotionCandidate } from './turn'

function person(id: string, role: Role, abilities: [number, number, number], teamId: string | null = 'T01'): Employee {
  return { id, name: id, birthTurn: -120, entryType: 'initial', role, teamId, abilities: { contributor: abilities[0], manager: abilities[1], executive: abilities[2] } }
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

describe('quarterly simulation', () => {
  it('matches a hand-calculated company: 100 output and unchanged abilities', () => {
    const state = resolveTurn(createSimulation(smallCompany()), [])
    expect(state.turn).toBe(1)
    expect(state.reports[0]!.grossOutput).toBeCloseTo(300, 10)
    expect(state.reports[0]!.events).toEqual([])
    assertConsistency(state)
  })

  it('fills the executive vacancy and then the new management vacancy by observed performance', () => {
    const initial = createSimulation(smallCompany())
    const before = structuredClone(initial)
    const next = resolveTurn(initial, [{ kind: 'natural-departure', employeeId: 'X01' }])
    const promotions = next.reports[0]!.events.filter((event) => event.kind === 'promotion')
    expect(promotions.map((event) => [event.employee.id, event.employee.role])).toEqual([['M01', 'executive'], ['C01', 'manager']])
    expect(next.organization.employees.find((employee) => employee.id === 'C01')!.abilities).toEqual({ contributor: 80, manager: 10, executive: 20 })
    expect(next.pendingHires).toEqual([{ positionId: 'T01-member-1', requestedTurn: 1, arrivalTurn: 2 }])
    expect(next.reports[0]!.grossOutput).toBeCloseTo(300, 10)
    expect(next.reports[0]!.vacancyCount).toBe(1)
    expect(initial).toEqual(before)
    assertConsistency(next)
  })

  it('hires at the following turn end, without counting work before arrival', () => {
    const one = resolveTurn(createSimulation(smallCompany()), [{ kind: 'natural-departure', employeeId: 'X01' }])
    const two = resolveTurn(one, [])
    const report = two.reports[1]!
    expect(report.grossOutput).toBeCloseTo(3 * 20 * 0.84 * 0.92, 10)
    const hired = report.events.find((event) => event.kind === 'hire')!
    expect(hired.employee.id).toBe('H2-T01-member-1')
    expect(hired.employee.name).not.toContain('undefined')
    expect(report.observations.some((observation) => observation.employeeId === hired.employee.id)).toBe(false)
    expect(two.pendingHires).toHaveLength(0)
    expect(two.organization.employees).toHaveLength(4)
    const three = resolveTurn(two, [])
    expect(three.reports[2]!.observations.some((observation) => observation.employeeId === hired.employee.id)).toBe(true)
    expect(three.totals.grossOutput).toBeCloseTo(three.reports.reduce((sum, item) => sum + item.grossOutput, 0), 10)
    assertConsistency(two)
    assertConsistency(three)
  })

  it('does not promote anyone twice or promote new arrivals in their arrival turn', () => {
    const initial = createSimulation(smallCompany())
    const one = resolveTurn(initial, [{ kind: 'natural-departure', employeeId: 'X01' }, { kind: 'natural-departure', employeeId: 'M01' }])
    expect(one.organization.employees.find((employee) => employee.role === 'executive')).toBeUndefined()
    expect(one.organization.employees.find((employee) => employee.role === 'manager')!.id).toBe('C01')
    const two = resolveTurn(one, [])
    expect(two.organization.employees.find((employee) => employee.role === 'executive')!.id).toBe('C01')
    const arrivals = two.reports[1]!.events.filter((event) => event.kind === 'hire').map((event) => event.employee.id)
    const promoted = two.reports[1]!.events.filter((event) => event.kind === 'promotion').map((event) => event.employee.id)
    expect(arrivals.every((id) => !promoted.includes(id))).toBe(true)
    assertConsistency(one)
    assertConsistency(two)
  })

  it('survives complete staff turnover and restores workers before managers', () => {
    const initial = createSimulation(smallCompany())
    const one = resolveTurn(initial, initial.organization.employees.map((employee) => ({ kind: 'natural-departure', employeeId: employee.id })))
    expect(one.organization.employees).toHaveLength(0)
    expect(one.reports[0]!.vacancyCount).toBe(4)
    expect(one.pendingHires).toHaveLength(2)
    const two = resolveTurn(one, [])
    expect(two.reports[1]!.grossOutput).toBe(0)
    expect(two.organization.employees).toHaveLength(2)
    const three = resolveTurn(two, [])
    expect(three.organization.employees.filter((employee) => employee.role === 'manager')).toHaveLength(1)
    expect(three.organization.employees.filter((employee) => employee.role === 'executive')).toHaveLength(0)
    assertConsistency(three)
  })

  it('uses explicit vacancy multipliers and leaves empty contributor seats at zero output', () => {
    const original = smallCompany()
    const organization: Organization = { ...original, employees: [original.employees[2]!], teams: [{ ...original.teams[0]!, managerId: null, memberIds: ['C01', null] }] }
    expect(measurePerformance(organization).grossOutput).toBeCloseTo(3 * 80 * 0.75 * 0.85, 10)
  })

  it('selects deterministically from observed scores and handles no candidates', () => {
    const a = { employeeId: 'A', role: 'contributor' as const, score: 50 }
    const b = { employeeId: 'B', role: 'contributor' as const, score: 50 }
    expect(selectPromotionCandidate([b, a])?.employeeId).toBe('A')
    expect(selectPromotionCandidate([])).toBeUndefined()
  })

  it('never promotes a person who left in the same turn', () => {
    const state = resolveTurn(createSimulation(smallCompany()), [{ kind: 'natural-departure', employeeId: 'M01' }, { kind: 'natural-departure', employeeId: 'C01' }])
    expect(state.organization.employees.find((employee) => employee.role === 'manager')!.id).toBe('C02')
    assertConsistency(state)
  })

  it('rejects duplicate or nonexistent departure events without changing the input', () => {
    const initial = createSimulation(smallCompany())
    const before = structuredClone(initial)
    expect(() => resolveTurn(initial, [{ kind: 'natural-departure', employeeId: 'M01' }, { kind: 'natural-departure', employeeId: 'M01' }])).toThrow()
    expect(() => resolveTurn(initial, [{ kind: 'natural-departure', employeeId: 'missing' }])).toThrow()
    expect(initial).toEqual(before)
  })

  it('reproduces 120 turns with stable IDs, preserved abilities and consistent accounting', () => {
    let a = createSimulation()
    let b = createSimulation()
    const abilities = new Map(a.organization.employees.map((employee) => [employee.id, employee.abilities]))
    for (let turn = 1; turn <= 120; turn += 1) {
      a = advanceTurn(a)
      b = advanceTurn(b)
      assertConsistency(a)
      for (const employee of a.organization.employees) {
        if (abilities.has(employee.id)) expect(employee.abilities).toEqual(abilities.get(employee.id))
        else abilities.set(employee.id, employee.abilities)
      }
    }
    expect(a).toEqual(b)
    expect(a.departures.length).toBeGreaterThan(0)
    expect(a.reports.some((report) => report.events.some((event) => event.kind === 'promotion'))).toBe(true)
  })
})
