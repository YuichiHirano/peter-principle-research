import { expect, it } from 'vitest'
import { MODEL_VERSION, type Employee, type Organization } from '../domain/organization'
import type { Policy } from '../domain/policy'
import { careerProspects, matchTransfers } from './market'
import { createSimulation, resolveTurn, advanceTurn, getPositions } from './turn'
const person = (id: string, current: number, next: number): Employee => ({ id, name: id, birthTurn: -120, entryType: 'initial', role: 'contributor', teamId: 'T01', abilities: { contributor: current, manager: next, executive: 50 } })
function company(id: string, promotion: Policy['promotion'], employees: Employee[], vacancies = 0, basis: 'score' | 'rank' = 'score') {
  const boss: Employee = { ...person(id + ':boss', 50, 50), role: 'manager' }
  const organization: Organization = { modelVersion: MODEL_VERSION, config: { seed: 'market-unit', correlation: 0, mobilityBasis: basis, mobilityRate: 1, mobilityThreshold: 0 }, employees: [boss, ...employees], teams: [{ id: 'T01', name: 'team', managerId: boss.id, memberIds: [...employees.map((p) => p.id), ...Array<string | null>(vacancies).fill(null)] }] }
  // Add a top seat so the manager is not promoted during the fixture turn.
  const executive: Employee = { ...person(id + ':top', 50, 50), role: 'executive', teamId: null }
  return resolveTurn(createSimulation({ ...organization, employees: [...organization.employees, executive] }, { promotion }, id, false), [])
}
it('a strong practitioner prefers the company evaluating current-role ability; inverse strengths prefer aptitude', () => {
  const practitioner = person('p', 90, 10), manager = person('m', 10, 90)
  const companies = [company('merit', 'performance', []), company('nova', 'aptitude', [])]
  expect(careerProspects(practitioner, companies).map((p) => p.outlook)).toEqual([90, 10])
  expect(careerProspects(manager, companies).map((p) => p.outlook)).toEqual([10, 90])
})
it('rank outlook accounts for competition, ties and random selection, and is not a probability', () => {
  const p = person('p', 80, 80)
  const strong = company('s', 'performance', [person('a', 90, 10), person('b', 80, 10)], 0, 'rank')
  const weak = company('w', 'performance', [person('c', 20, 10), person('d', 30, 10)], 0, 'rank')
  const random = company('r', 'random', [person('e', 90, 90)], 0, 'rank')
  const prospects = careerProspects(p, [strong, weak, random])
  expect(prospects[0]!.outlook).toBeCloseTo(100 / 3)
  expect(prospects[1]!.outlook).toBeCloseTo(250 / 3)
  expect(prospects[2]!.outlook).toBe(50)
  expect(prospects[0]!.rank).toBe(2)
})
it('matches real same-role transfers along a vacancy chain without copying or growing people', () => {
  const practitioner = person('p', 90, 10), manager = person('m', 10, 90)
  const companies = [company('nova', 'aptitude', [practitioner]), company('merit', 'performance', [manager], 1)]
  const before = structuredClone(companies)
  const [nova, merit] = matchTransfers(companies)
  expect(nova!.organization.employees.find((e) => e.id === 'm')!.abilities).toEqual(manager.abilities)
  expect(merit!.organization.employees.find((e) => e.id === 'p')!.abilities).toEqual(practitioner.abilities)
  expect(nova!.reports.at(-1)!.incomingTransfers).toBe(1)
  expect(merit!.reports.at(-1)!.incomingTransfers).toBe(1)
  expect(nova!.pendingHires).toHaveLength(0)
  const all = [nova!, merit!].flatMap((c) => c.organization.employees)
  expect(all).toHaveLength(companies.flatMap((c) => c.organization.employees).length)
  expect(new Set(all.map((p) => p.id)).size).toBe(all.length)
  expect(companies).toEqual(before)
  const reordered = matchTransfers([...companies].reverse()).reverse()
  expect(reordered).toEqual([nova, merit])
})
it('full destinations wait; equal outlook and top-level agents stay; zero mobility suppresses transfers', () => {
  const p = person('p', 90, 10), m = person('m', 10, 90)
  const full = matchTransfers([company('nova', 'aptitude', [p]), company('merit', 'performance', [m])])
  expect(full.every((c) => c.reports.at(-1)!.incomingTransfers === 0)).toBe(true)
  expect(full.flatMap((c) => c.reports.at(-1)!.offers).every((o) => !o.accepted)).toBe(true)
  const tie = matchTransfers([company('a', 'performance', [p]), company('b', 'performance', [], 1)])
  expect(tie.flatMap((c) => c.reports.at(-1)!.offers)).toEqual([])
  const off = [company('nova', 'aptitude', [p]), company('merit', 'performance', [], 1)].map((c) => ({ ...c, organization: { ...c.organization, config: { ...c.organization.config, mobilityRate: 0 } } }))
  expect(matchTransfers(off).flatMap((c) => c.reports.at(-1)!.offers)).toEqual([])
})
it('keeps population, seats, fixed abilities and transfer accounting consistent over many turns', () => {
  let state = createSimulation()
  const abilities = new Map<string, Employee['abilities']>()
  const world = (s: typeof state) => [s, ...s.rivals!.map((r) => r.simulation)]
  for (const c of world(state)) for (const p of c.organization.employees) abilities.set(p.id, p.abilities)
  let totalTransfers = 0
  for (let m = 0; m < 48; m++) {
    const beforeCount = world(state).reduce((s, c) => s + c.organization.employees.length, 0)
    state = advanceTurn(state)
    const companies = world(state), reports = companies.map((c) => c.reports.at(-1)!)
    const people = companies.flatMap((c) => c.organization.employees)
    expect(people.length).toBe(beforeCount - reports.reduce((s, r) => s + r.naturalDepartures + r.retirements, 0) + reports.flatMap((r) => r.events).filter((e) => e.kind === 'hire').length)
    expect(new Set(people.map((p) => p.id)).size).toBe(people.length)
    const incoming = reports.reduce((s, r) => s + r.incomingTransfers, 0), outgoing = reports.reduce((s, r) => s + r.voluntaryDepartures, 0)
    expect(incoming).toBe(outgoing); totalTransfers += incoming
    for (const p of people) { if (abilities.has(p.id)) expect(p.abilities).toEqual(abilities.get(p.id)); else abilities.set(p.id, p.abilities) }
    for (const c of companies) { const positions = getPositions(c.organization); expect(positions.filter((p) => p.employeeId)).toHaveLength(c.organization.employees.length); for (const h of c.pendingHires) expect(positions.find((p) => p.id === h.positionId)!.employeeId).toBeNull() }
  }
  expect(totalTransfers).toBeGreaterThan(0)
})

it('destination selects the stronger applicant and mobility thresholds are strict', () => {
  const strong = person('strong', 90, 10), weak = person('weak', 70, 10)
  const input = [company('nova', 'aptitude', [weak, strong]), company('merit', 'performance', [], 1)]
  const result = matchTransfers(input)
  expect(result[1]!.organization.employees.some((p) => p.id === strong.id)).toBe(true)
  expect(result[0]!.organization.employees.some((p) => p.id === weak.id)).toBe(true)
  const threshold = input.map((c) => ({ ...c, organization: { ...c.organization, config: { ...c.organization.config, mobilityThreshold: 80 } } }))
  expect(matchTransfers(threshold).every((c) => c.reports.at(-1)!.incomingTransfers === 0)).toBe(true)
})

it('uses unique human numbers across companies and retains them through hires and transfers', () => {
  let state = createSimulation()
  const names = new Map<string, string>()
  const seen = new Set<string>()
  for (let turn = 0; turn <= 8; turn++) {
    if (turn) state = advanceTurn(state)
    for (const firm of [state, ...state.rivals!.map(r => r.simulation)]) {
      for (const person of firm.organization.employees) {
        if (names.has(person.id)) {
          expect(person.name).toBe(names.get(person.id))
        } else {
          expect(person.name).toMatch(/^human-[1-9]\d*$/)
          expect(seen.has(person.name)).toBe(false)
          seen.add(person.name)
          names.set(person.id, person.name)
        }
      }
    }
  }
  expect(names.get('E001')).toBe('human-1')
  expect(names.get('nova:E081')).toBe('human-303')
  expect(names.size).toBeGreaterThan(555)
})
