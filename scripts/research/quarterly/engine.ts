import { ageAt } from '../../../src/domain/organization'
import type { Policy } from '../../../src/domain/policy'
import type { SimulationState } from '../../../src/domain/simulation'
import { createEmployee, createOrganization } from '../../../src/simulation/initialize'
import { createSimulation, generateExternalDepartures, resolveTurn } from '../../../src/simulation/turn'
import { matchTransfers } from '../../../src/simulation/market'

export const STUDY = 'peter-quarterly-2026-10'
export const N = 64, TURNS = 80, CHECKPOINTS = [12, 40, 80]
export interface Condition {
  id: string; environment: string; family: 'quarter-no-retirement' | 'quarter-retirement' | 'annual-hires'
  rho: number; monthlyMobility: number; mobility: number; weight: number
}
export function design(): Condition[] {
  const cells: Condition[] = []
  for (const family of ['quarter-no-retirement', 'quarter-retirement', 'annual-hires'] as const)
    for (const rho of family === 'annual-hires' ? [0, .5] : [0, .5, 1])
      for (const monthlyMobility of [0, .05, .2]) for (const weight of [0, .5, 1]) {
        const environment = `${family}-r${rho}-m${monthlyMobility}`
        cells.push({ id: `${environment}-w${weight}`, environment, family, rho, monthlyMobility,
          mobility: 1 - (1 - monthlyMobility) ** 3, weight })
      }
  return cells
}
export function policy(weight: number): Policy {
  return weight === 0 ? { promotion: 'aptitude' } : weight === 1 ? { promotion: 'performance' }
    : { promotion: 'mixed', performanceWeight: weight * 100, aptitudeWeight: (1 - weight) * 100 }
}
export function initialize(c: Condition, replicate: number): SimulationState[] {
  const seed = `retention-20261004-${replicate}`
  const config = { seed, correlation: c.rho, mobilityRate: c.mobility, mobilityThreshold: 5,
    mobilityBasis: 'rank' as const, performanceNoise: 0, aptitudeNoise: 0, workLuck: 0, duration: 80 as const,
    entryAge: 22, retirementAge: 65, retirementEnabled: c.family !== 'quarter-no-retirement', annualExitRate: .06,
    hiringCycle: c.family === 'annual-hires' ? 'annual' as const : 'quarterly' as const, transferHiring: 'current' as const }
  const template = createOrganization(config)
  return ['own', 'r1', 'r2', 'r3', 'r4'].map((companyId, j) => {
    const id = (old: string | null) => old ? `${companyId}:${old}` : null
    // Independent people across firms, identical people across paired policy worlds.
    const organization = { ...template,
      employees: template.employees.map((p, i) => createEmployee(config, id(p.id)!, i, p.role, p.teamId)),
      teams: template.teams.map((t) => ({ ...t, managerId: id(t.managerId), memberIds: t.memberIds.map(id) })) }
    const w = j === 0 ? c.weight : [1, .75, .25, 0][j - 1]!
    return createSimulation(organization, policy(w), companyId, false)
  })
}
export function capacity(s: SimulationState): number { return s.organization.employees.reduce((sum, p) => sum + p.abilities[p.role], 0) }
export function ledger(s: SimulationState) {
  let retired = 0, retiredN = 0, hiredN = 0
  let natural = 0, promotion = 0, hire = 0, incoming = 0, outgoing = 0, incomingN = 0, outgoingN = 0
  let contributorIncoming = 0, contributorOutgoing = 0, contributorIncomingN = 0, contributorOutgoingN = 0
  for (const e of s.reports.at(-1)!.events) {
    if (e.kind === 'promotion') promotion += e.employee.abilities[e.employee.role] - e.employee.abilities[e.fromRole]
    if (e.kind === 'hire') { hire += e.employee.abilities[e.employee.role]; hiredN++ }
    if (e.kind === 'transfer') {
      incoming += e.employee.abilities[e.employee.role]; incomingN++
      if (e.employee.role === 'contributor') { contributorIncoming += e.employee.abilities.contributor; contributorIncomingN++ }
    }
    if (e.kind === 'departure') {
      if (e.reason === 'natural') natural += e.employee.abilities[e.employee.role]
      else if (e.reason === 'retirement') { retired += e.employee.abilities[e.employee.role]; retiredN++ }
      else {
        outgoing += e.employee.abilities[e.employee.role]; outgoingN++
        if (e.employee.role === 'contributor') { contributorOutgoing += e.employee.abilities.contributor; contributorOutgoingN++ }
      }
    }
  }
  return { retired, retiredN, hiredN, natural, promotion, hire, incoming, outgoing, incomingN, outgoingN, contributorIncoming, contributorOutgoing, contributorIncomingN, contributorOutgoingN }
}
export function step(states: SimulationState[], c: Condition) {
  const before = states.map(capacity)
  const priorPeople = new Map(states.flatMap((s) => s.organization.employees.map((p) => [p.id, p] as const)))
  const resolved = states.map((s) => resolveTurn(s, generateExternalDepartures(s)))
  const after = c.mobility === 0 ? resolved : matchTransfers(resolved)
  const flows = after.map(ledger)
  after.forEach((s, j) => {
    const f = flows[j]!
    if (Math.abs(capacity(s) - before[j]! - (-f.natural - f.retired + f.promotion + f.hire + f.incoming - f.outgoing)) > 1e-7)
      throw new Error('Role-ability accounting failed')
    if (s.organization.employees.length !== states[j]!.organization.employees.length - s.reports.at(-1)!.naturalDepartures - f.retiredN + f.hiredN + f.incomingN - f.outgoingN) throw new Error('Population accounting failed')
    for (const p of s.organization.employees) {
      const old = priorPeople.get(p.id)
      if (old && (old.birthTurn !== p.birthTurn || old.abilities.contributor !== p.abilities.contributor || old.abilities.manager !== p.abilities.manager || old.abilities.executive !== p.abilities.executive)) throw new Error('Age or abilities changed in transit')
    }
  })
  if (Math.abs(flows.reduce((v, f) => v + f.incoming - f.outgoing, 0)) > 1e-7) throw new Error('Market transfer conservation failed')
  for (const s of after) if (s.organization.config.retirementEnabled && s.organization.employees.some((p) => ageAt(p, s.turn) >= 65)) throw new Error('Over-age employee remains after retirement')
  const ids = after.flatMap((s) => s.organization.employees.map((p) => p.id))
  if (new Set(ids).size !== ids.length) throw new Error('Duplicated worker')
  return { states: after, flows }
}
export function trajectory(c: Condition, replicate: number, turns = TURNS) {
  let states = initialize(c, replicate)
  const accum = states.map(() => ({ retired: 0, retiredN: 0, hiredN: 0, capacityTurns: 0, headcountTurns: 0, natural: 0, promotion: 0, hire: 0, incoming: 0, outgoing: 0,
    incomingN: 0, outgoingN: 0, contributorIncoming: 0, contributorOutgoing: 0, contributorIncomingN: 0, contributorOutgoingN: 0 }))
  const initialCapacity = states.map(capacity)
  const initialTop = states.map((s) => new Set(s.organization.employees.filter((p) => p.role === 'contributor' && p.abilities.contributor >= 69.88).map((p) => p.id)))
  const rows: Array<Record<string, number | string | null>> = []
  for (let turn = 1; turn <= turns; turn++) {
    const next = step(states, c); states = next.states
    states.forEach((s, j) => {
      const a = accum[j]!, f = next.flows[j]!
      for (const k of Object.keys(f) as (keyof typeof f)[]) a[k] += f[k]
      a.capacityTurns += capacity(s); a.headcountTurns += s.organization.employees.length
      if (CHECKPOINTS.includes(turn) || turn === turns) {
        const people = s.organization.employees
        const mean = (role: 'contributor' | 'manager' | 'executive') => {
          const group = people.filter((p) => p.role === role)
          return group.length ? group.reduce((v, p) => v + p.abilities[role], 0) / group.length : null
        }
        rows.push({ condition: c.id, environment: c.environment, family: c.family, rho: c.rho, mobility: c.mobility,
          weight: c.weight, replicate, company: s.companyId, turn, years: turn / 4, monthlyMobility: c.monthlyMobility, output: s.totals.grossOutput,
          meanAge: people.length ? people.reduce((v, p) => v + ageAt(p, turn), 0) / people.length : null,
          capacity: capacity(s), meanCapacity: a.capacityTurns / turn, headcount: people.length,
          meanHeadcount: a.headcountTurns / turn, contributor: mean('contributor'), manager: mean('manager'), executive: mean('executive'),
          initialCapacity: initialCapacity[j]!, initialTop: initialTop[j]!.size,
          retainedInitialTop: people.filter((p) => initialTop[j]!.has(p.id)).length, ...a })
      }
    })
    states = states.map((s) => ({ ...s, reports: s.reports.slice(-12), departures: [] }))
  }
  return rows
}
