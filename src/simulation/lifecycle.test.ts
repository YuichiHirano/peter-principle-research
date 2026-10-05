import { expect, it } from 'vitest'
import { ageAt, DEFAULT_CONFIG, nextHiringTurn } from '../domain/organization'
import { createOrganization } from './initialize'
import { advanceTurn, createSimulation, generateExternalDepartures, resolveTurn } from './turn'
import { quarterlyProbability } from './constants'
import { captureSession, restoreSession } from '../persistence/session'

it('ages advance by a quarter without changing birth dates or abilities', () => {
  const initial = createOrganization({ ...DEFAULT_CONFIG, annualExitRate: 0, mobilityRate: 0, retirementEnabled: false })
  expect(initial.employees.every((p) => ageAt(p, 0) >= 22 && ageAt(p, 0) < 65)).toBe(true)
  let state = createSimulation(initial, { promotion: 'performance' }, 'own', false)
  for (let i = 0; i < 4; i++) state = advanceTurn(state)
  expect(state.organization.employees).toEqual(initial.employees)
  for (const p of state.organization.employees) expect(ageAt(p, 4) - ageAt(p, 0)).toBe(1)
})

it('converts annual exit hazards and exposes exact quarterly time labels', () => {
  expect(1 - (1 - quarterlyProbability(.06)) ** 4).toBeCloseTo(.06, 12)
  expect(quarterlyProbability(0)).toBe(0)
  expect(quarterlyProbability(1)).toBe(1)
  expect([0,1,2,3,4,5].map((t) => nextHiringTurn(t, { ...DEFAULT_CONFIG, hiringCycle: 'annual' }))).toEqual([1,5,5,5,5,9])
})

it('retires at the age boundary exactly once, before promotion or a transfer', () => {
  const org = createOrganization({ ...DEFAULT_CONFIG, annualExitRate: 0, mobilityRate: 1 })
  const initial = { ...org, employees: org.employees.map((p) => ({ ...p, birthTurn: p.id === 'E001' || p.id === 'E012' ? 1 - 65 * 4 : -30 * 4 })) }
  const state = createSimulation(initial, { promotion: 'performance' }, 'own', false)
  expect(generateExternalDepartures(state)).toEqual([{ kind: 'retirement', employeeId: 'E001' }, { kind: 'retirement', employeeId: 'E012' }])
  const next = advanceTurn(state), report = next.reports[0]!
  expect(report.retirements).toBe(2)
  expect(report.naturalDepartures).toBe(0)
  expect(next.organization.employees.some((p) => ['E001','E012'].includes(p.id))).toBe(false)
  expect(report.events.filter((e) => e.kind === 'promotion').every((e) => !['E001','E012'].includes(e.employee.id))).toBe(true)
  expect(report.events.filter((e) => e.kind === 'departure').map((e) => ageAt(e.employee, report.turn))).toEqual([65,65])
  const allExit = createSimulation({ ...initial, config: { ...initial.config, annualExitRate: 1 } }, state.policy, 'own', false)
  const departures = generateExternalDepartures(allExit)
  expect(new Set(departures.map((d) => d.employeeId)).size).toBe(departures.length)
  expect(departures.find((d) => d.employeeId === 'E012')?.kind).toBe('retirement')
})

it('hires graduates only at the selected cycle, at entry age and before their first output', () => {
  for (const hiringCycle of ['quarterly','annual'] as const) {
    const initial = createSimulation(createOrganization({ ...DEFAULT_CONFIG, hiringCycle, annualExitRate: 0, retirementEnabled: false, mobilityRate: 0 }), { promotion: 'performance' }, 'own', false)
    let state = resolveTurn(initial, [{ kind: 'natural-departure', employeeId: 'E012' }])
    const arrival = hiringCycle === 'annual' ? 5 : 2
    expect(state.pendingHires[0]?.arrivalTurn).toBe(arrival)
    while (state.turn < arrival) {
      state = advanceTurn(state)
      if (state.turn < arrival) expect(state.reports.at(-1)!.graduateHires).toBe(0)
    }
    const event = state.reports.at(-1)!.events.find((e) => e.kind === 'hire')!
    expect(event.employee.entryType).toBe('graduate')
    expect(ageAt(event.employee, state.turn)).toBe(22)
    expect(state.reports.at(-1)!.observations.some((o) => o.employeeId === event.employee.id)).toBe(false)
    const next = advanceTurn(state)
    expect(next.reports.at(-1)!.observations.some((o) => o.employeeId === event.employee.id)).toBe(true)
    expect(ageAt(event.employee, next.turn)).toBe(22.25)
  }
})

it('round-trips lifecycle options, retirement events and employee birth dates', () => {
  let state = createSimulation(createOrganization({ ...DEFAULT_CONFIG, seed: 'lifecycle-save', entryAge: 24, retirementAge: 60, hiringCycle: 'annual' }))
  for (let i = 0; i < 12; i++) state = advanceTurn(state)
  expect(state.reports.some((r) => r.retirements > 0)).toBe(true)
  expect(restoreSession(captureSession('age', state, state)).a).toEqual(state)
  expect(() => restoreSession({ ...captureSession('old',state,state), modelVersion: '2.0.0', schemaVersion: 2 })).toThrow('旧月次')
})
