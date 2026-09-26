import { createOrganization } from '../../../src/simulation/initialize'
import { createSimulation, resolveMonth, measurePerformance, generateExternalDepartures } from '../../../src/simulation/month'
import { aggregatePerformance } from '../../../src/simulation/evaluation'
import type { Role } from '../../../src/domain/organization'
import type { ExternalDeparture, SimulationState } from '../../../src/domain/simulation'
import type { Policy } from '../../../src/domain/policy'
export const STUDY = 'peter-staged-2026-09'
export const N = 64
export const MONTHS = [0, 36, 120, 240]
export const ROLE_ORDER: Role[] = ['contributor', 'manager', 'executive']
export interface Condition { id: string; rho: number; noise: number; policy: 'performance' | 'random' | 'aptitude'; exit: boolean; threshold: number; window: 1 | 3 | 12; stages: number[] }
export function design(): Condition[] {
  const conditions = new Map<string, Condition>()
  const add = (stage: number, rho: number, noise = 0, policy: Condition['policy'] = 'performance', exit = false, threshold = 0, window: Condition['window'] = 1) => {
    const id = `r${rho}-e${noise}-${policy}-x${+exit}-d${threshold}-w${window}`
    const old = conditions.get(id)
    if (old) { if (!old.stages.includes(stage)) old.stages.push(stage) }
    else conditions.set(id, { id, rho, noise, policy, exit, threshold, window, stages: [stage] })
  }
  for (const rho of [0, .25, .5, .75, 1]) for (const policy of ['performance', 'random', 'aptitude'] as const) add(1, rho, 0, policy)
  for (const rho of [0, .5, 1]) for (const noise of [0, 5, 15, 30]) for (const exit of [false, true]) add(2, rho, noise, 'performance', exit)
  for (const rho of [0, .5, 1]) for (const threshold of [0, 10, 20]) for (const window of [1, 3, 12] as const) add(3, rho, 15, 'performance', true, threshold, window)
  return [...conditions.values()]
}
/** Percentile midrank: larger means higher; all ties have 50. */
export function percentile(values: number[], value: number): number {
  if (!values.length) throw new Error('Empty comparison group')
  let lower = 0, equal = 0
  for (const other of values) { if (other < value - 1e-9) lower++; else if (Math.abs(other - value) <= 1e-9) equal++ }
  return 100 * (lower + .5 * equal) / values.length
}
export function undervalued(state: SimulationState, condition: Condition): ExternalDeparture[] {
  if (!condition.exit) return []
  const observations = measurePerformance(state.organization, state.month + 1).observations
  const evaluation = observations.map((o) => ({ id: o.employeeId, role: o.role, truth: o.rawScore!, score: aggregatePerformance(state.reports, o, condition.window).performance }))
  const departures: ExternalDeparture[] = []
  for (const role of ROLE_ORDER) {
    const group = evaluation.filter((o) => o.role === role)
    const truth = group.map((o) => o.truth), scores = group.map((o) => o.score)
    for (const person of group) if (percentile(truth, person.truth) - percentile(scores, person.score) > condition.threshold + 1e-9) departures.push({ kind: 'voluntary-departure', employeeId: person.id })
  }
  return departures
}
export function trajectory(condition: Condition, replicate: number, compact = true) {
  const seed = `peter-staged-fixed-v1-${replicate}`
  const policy: Policy = { promotion: condition.policy, evaluationWindow: condition.window }
  let state = createSimulation(createOrganization({ seed, correlation: condition.rho, duration: 240, workLuck: 0, performanceNoise: condition.noise, aptitudeNoise: 0, mobilityRate: 0 }), policy, 'own', false)
  let cumulativeCapacity = 0, personMonths = 0, outgoing = 0, natural = 0, hires = 0, promotions = 0, departedAbility = 0, departedCurrentAbility = 0, vacancies = 0
  const rows: Record<string, unknown>[] = []
  const snapshot = () => {
    const employees = state.organization.employees
    const capacity = employees.reduce((s, p) => s + p.abilities[p.role], 0)
    const roleMean = (role: Role) => { const list = employees.filter((p) => p.role === role); return list.length ? list.reduce((s, p) => s + p.abilities[role], 0) / list.length : null }
    rows.push({ condition: condition.id, replicate, seed, month: state.month, capacity, cumulativeCapacity, teamOutput: state.totals.grossOutput, personMonths, outgoing, natural, hires, promotions, departedAbility, departedCurrentAbility, vacancyMonths: vacancies, headcount: employees.length, exitRate: personMonths ? 100 * outgoing / personMonths : 0, contributorAbility: roleMean('contributor'), managerAbility: roleMean('manager'), executiveAbility: roleMean('executive'), people: employees.map((p) => [p.abilities.contributor, p.abilities.manager, p.abilities.executive, ROLE_ORDER.indexOf(p.role)]) })
  }
  snapshot()
  for (let month = 1; month <= 240; month++) {
    const before = state.organization.employees
    cumulativeCapacity += before.reduce((s, p) => s + p.abilities[p.role], 0)
    personMonths += before.length
    const naturalEvents = generateExternalDepartures(state)
    const naturalIds = new Set(naturalEvents.map((e) => e.employeeId))
    const exits = undervalued(state, condition).filter((e) => !naturalIds.has(e.employeeId))
    const leaving = new Set(exits.map((e) => e.employeeId))
    departedAbility += before.filter((p) => leaving.has(p.id)).reduce((s, p) => s + p.abilities.contributor, 0)
    departedCurrentAbility += before.filter((p) => leaving.has(p.id)).reduce((s, p) => s + p.abilities[p.role], 0)
    outgoing += exits.length; natural += naturalEvents.length
    state = resolveMonth(state, [...naturalEvents, ...exits])
    const report = state.reports.at(-1)!
    hires += report.events.filter((e) => e.kind === 'hire').length
    promotions += report.events.filter((e) => e.kind === 'promotion').length
    vacancies += report.vacancyCount
    if (new Set(state.organization.employees.map((p) => p.id)).size !== state.organization.employees.length) throw new Error('Duplicate agent')
    if (MONTHS.includes(month)) snapshot()
    if (compact) state = { ...state, reports: state.reports.slice(-12), departures: [] }
  }
  return rows
}
