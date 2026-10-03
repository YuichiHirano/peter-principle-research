import type { Policy } from '../../../src/domain/policy'
import type { SimulationState } from '../../../src/domain/simulation'
import { createEmployee, createOrganization } from '../../../src/simulation/initialize'
import { createSimulation, generateExternalDepartures, resolveMonth } from '../../../src/simulation/month'
import { matchTransfers } from './market'

export const STUDY = 'peter-retention-2026-10'
export const N = 64, MONTHS = 120
export interface Condition {
  id: string; environment: string; family: string; rho: number; mobility: number; weight: number
  hiring: 'current' | 'linked'; basis: 'rank' | 'score'; rivals: 'mixed' | 'performance' | 'aptitude'
  noise: number; threshold: number
}
export function design(): Condition[] {
  const cells: Condition[] = []
  const add = (family: string, rho: number, mobility: number, weights: number[], extra: Partial<Condition> = {}) => {
    const environment = `${family}-r${rho}-m${mobility}`
    for (const weight of weights) cells.push({ id: `${environment}-w${weight}`, environment, family, rho, mobility, weight,
      hiring: 'current', basis: 'rank', rivals: 'mixed', noise: 0, threshold: 5, ...extra })
  }
  for (const rho of [0, .5, 1]) for (const mobility of [0, .05, .2, 1])
    add('main', rho, mobility, rho === .5 && mobility === .2 ? [0, .25, .5, .75, 1] : [0, .5, 1])
  for (const rho of [0, .5]) {
    add('linked-hiring', rho, .2, [0, 1], { hiring: 'linked' })
    add('score', rho, .2, [0, 1], { basis: 'score' })
    add('all-performance', rho, .2, [0, 1], { rivals: 'performance' })
    add('all-aptitude', rho, .2, [0, 1], { rivals: 'aptitude' })
    add('noise10', rho, .2, [0, 1], { noise: 10 })
    add('threshold15', rho, .2, [0, 1], { threshold: 15 })
  }
  return cells
}
export function policy(weight: number): Policy {
  return weight === 0 ? { promotion: 'aptitude' } : weight === 1 ? { promotion: 'performance' }
    : { promotion: 'mixed', performanceWeight: weight * 100, aptitudeWeight: (1 - weight) * 100 }
}
export function initialize(c: Condition, replicate: number): SimulationState[] {
  const seed = `retention-20261004-${replicate}`
  const config = { seed, correlation: c.rho, mobilityRate: c.mobility, mobilityThreshold: c.threshold,
    mobilityBasis: c.basis, performanceNoise: c.noise, aptitudeNoise: c.noise, workLuck: 0 }
  const template = createOrganization(config)
  return ['own', 'r1', 'r2', 'r3', 'r4'].map((companyId, j) => {
    const id = (old: string | null) => old ? `${companyId}:${old}` : null
    // Independent people across firms, identical people across paired policy worlds.
    const organization = { ...template,
      employees: template.employees.map((p, i) => createEmployee(config, id(p.id)!, i, p.role, p.teamId)),
      teams: template.teams.map((t) => ({ ...t, managerId: id(t.managerId), memberIds: t.memberIds.map(id) })) }
    const w = j === 0 ? c.weight : c.rivals === 'mixed' ? [1, .75, .25, 0][j - 1]! : c.rivals === 'performance' ? 1 : 0
    return createSimulation(organization, policy(w), companyId, false)
  })
}
export function capacity(s: SimulationState): number { return s.organization.employees.reduce((sum, p) => sum + p.abilities[p.role], 0) }
export function ledger(s: SimulationState) {
  let natural = 0, promotion = 0, hire = 0, incoming = 0, outgoing = 0, incomingN = 0, outgoingN = 0
  let contributorIncoming = 0, contributorOutgoing = 0, contributorIncomingN = 0, contributorOutgoingN = 0
  for (const e of s.reports.at(-1)!.events) {
    if (e.kind === 'promotion') promotion += e.employee.abilities[e.employee.role] - e.employee.abilities[e.fromRole]
    if (e.kind === 'hire') hire += e.employee.abilities[e.employee.role]
    if (e.kind === 'transfer') {
      incoming += e.employee.abilities[e.employee.role]; incomingN++
      if (e.employee.role === 'contributor') { contributorIncoming += e.employee.abilities.contributor; contributorIncomingN++ }
    }
    if (e.kind === 'departure') {
      if (e.reason === 'natural') natural += e.employee.abilities[e.employee.role]
      else {
        outgoing += e.employee.abilities[e.employee.role]; outgoingN++
        if (e.employee.role === 'contributor') { contributorOutgoing += e.employee.abilities.contributor; contributorOutgoingN++ }
      }
    }
  }
  return { natural, promotion, hire, incoming, outgoing, incomingN, outgoingN, contributorIncoming, contributorOutgoing, contributorIncomingN, contributorOutgoingN }
}
export function step(states: SimulationState[], c: Condition) {
  const before = states.map(capacity)
  const resolved = states.map((s) => resolveMonth(s, generateExternalDepartures(s)))
  const after = c.mobility === 0 ? resolved : matchTransfers(resolved, c.hiring)
  const flows = after.map(ledger)
  after.forEach((s, j) => {
    const f = flows[j]!
    if (Math.abs(capacity(s) - before[j]! - (-f.natural + f.promotion + f.hire + f.incoming - f.outgoing)) > 1e-7)
      throw new Error('Role-ability accounting failed')
  })
  if (Math.abs(flows.reduce((v, f) => v + f.incoming - f.outgoing, 0)) > 1e-7) throw new Error('Market transfer conservation failed')
  const ids = after.flatMap((s) => s.organization.employees.map((p) => p.id))
  if (new Set(ids).size !== ids.length) throw new Error('Duplicated worker')
  return { states: after, flows }
}
export function trajectory(c: Condition, replicate: number, months = MONTHS) {
  let states = initialize(c, replicate)
  const accum = states.map(() => ({ capacityMonths: 0, headcountMonths: 0, natural: 0, promotion: 0, hire: 0, incoming: 0, outgoing: 0,
    incomingN: 0, outgoingN: 0, contributorIncoming: 0, contributorOutgoing: 0, contributorIncomingN: 0, contributorOutgoingN: 0 }))
  const initialCapacity = states.map(capacity)
  const initialTop = states.map((s) => new Set(s.organization.employees.filter((p) => p.role === 'contributor' && p.abilities.contributor >= 69.88).map((p) => p.id)))
  const rows = []
  for (let month = 1; month <= months; month++) {
    const next = step(states, c); states = next.states
    states.forEach((s, j) => {
      const a = accum[j]!, f = next.flows[j]!
      for (const k of Object.keys(f) as (keyof typeof f)[]) a[k] += f[k]
      a.capacityMonths += capacity(s); a.headcountMonths += s.organization.employees.length
      if (month % 12 === 0 || month === months) {
        const people = s.organization.employees
        const mean = (role: 'contributor' | 'manager' | 'executive') => {
          const group = people.filter((p) => p.role === role)
          return group.length ? group.reduce((v, p) => v + p.abilities[role], 0) / group.length : null
        }
        rows.push({ condition: c.id, environment: c.environment, family: c.family, rho: c.rho, mobility: c.mobility,
          weight: c.weight, replicate, company: s.companyId, month, output: s.totals.grossOutput,
          capacity: capacity(s), meanCapacity: a.capacityMonths / month, headcount: people.length,
          meanHeadcount: a.headcountMonths / month, contributor: mean('contributor'), manager: mean('manager'), executive: mean('executive'),
          initialCapacity: initialCapacity[j], initialTop: initialTop[j]!.size,
          retainedInitialTop: people.filter((p) => initialTop[j]!.has(p.id)).length, ...a })
      }
    })
    states = states.map((s) => ({ ...s, reports: s.reports.slice(-12), departures: [] }))
  }
  return rows
}
