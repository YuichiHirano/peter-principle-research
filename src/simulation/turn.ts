import { ageAt, getCurrentFit, getFitBand, MONTHS_PER_TURN, nextHiringTurn } from '../domain/organization'
import type { Employee, Organization, Role } from '../domain/organization'
import type { ExternalDeparture, Financials, TurnReport, PerformanceObservation, Position, SimulationEvent, SimulationState } from '../domain/simulation'
import { DEFAULT_POLICY, promotionWeights, type Policy } from '../domain/policy'
import { createEmployee, createOrganization } from './initialize'
import { aggregatePerformance } from './evaluation'
import { assessAptitude, observedCandidate, rankCandidates } from './assessment'
import { keyedNormal, keyedUniform } from './random'

import { quarterlyProbability } from './constants'
import { createRivals, finishMarketTurn } from './market'
export { QUARTERLY_DEPARTURE_RATE } from './constants'
const ZERO_FINANCIALS: Financials = { grossOutput: 0 }
const ROLE_RANK: Readonly<Record<Role, number>> = { contributor: 0, manager: 1, executive: 2 }
const LOWER_ROLE: Partial<Record<Role, Role>> = { executive: 'manager', manager: 'contributor' }

export function getPositions(organization: Organization): Position[] {
  return [
    { id: 'executive', role: 'executive', teamId: null, employeeId: organization.employees.find((employee) => employee.role === 'executive')?.id ?? null },
    ...organization.teams.flatMap((team): Position[] => [
      { id: `${team.id}-manager`, role: 'manager', teamId: team.id, employeeId: team.managerId },
      ...team.memberIds.map((employeeId, index): Position => ({
        id: `${team.id}-member-${index + 1}`, role: 'contributor', teamId: team.id, employeeId,
      })),
    ]),
  ]
}

export function createSimulation(organization: Organization = createOrganization(), policy: Policy = DEFAULT_POLICY, companyId = 'own', withMarket = true): SimulationState {
  if (![1, 4, 12].includes(policy.evaluationWindow ?? 1)) throw new RangeError('評価期間は1・4・12ターンから選んでください。')
  promotionWeights(policy)
  return { companyId, ...(withMarket ? { rivals: createRivals(organization) } : {}), policyTimeline: [{ turn: 0, policy: { ...policy } }], turn: 0, organization, initialOrganization: organization, policy: { ...policy }, pendingHires: [], departures: [], reports: [], totals: { ...ZERO_FINANCIALS } }
}

/** Only observed current-role performance enters selection; no potential abilities. */
export function selectPromotionCandidate(candidates: readonly PerformanceObservation[]): PerformanceObservation | undefined {
  return [...candidates].sort((a, b) => b.score - a.score || (a.employeeId < b.employeeId ? -1 : a.employeeId > b.employeeId ? 1 : 0))[0]
}

export function measurePerformance(organization: Organization, turn = 1): { grossOutput: number; observations: PerformanceObservation[] } {
  const people = new Map(organization.employees.map((employee) => [employee.id, employee]))
  const executive = organization.employees.find((employee) => employee.role === 'executive')
  const executiveMultiplier = executive ? 0.9 + 0.2 * executive.abilities.executive / 100 : 0.85
  const observations: PerformanceObservation[] = []
  const observe = (person: Employee, output: number) => {
    const rawScore = person.abilities[person.role]
    observations.push({ employeeId: person.id, role: person.role, output, rawScore, kpi: rawScore, score: Math.min(100, Math.max(0, rawScore + (organization.config.performanceNoise ?? 0) * keyedNormal(organization.config.seed, 'performance-measurement', turn, person.id, person.role))) })
  }
  let grossOutput = 0
  for (const team of organization.teams) {
    const manager = team.managerId ? people.get(team.managerId) : undefined
    const managerMultiplier = manager ? 0.8 + 0.4 * manager.abilities.manager / 100 : 0.75
    let teamOutput = 0
    for (const id of team.memberIds) {
      const employee = id ? people.get(id) : undefined
      if (!employee) continue
      const luck = Math.min(2, Math.max(0, 1 + (organization.config.workLuck ?? 0) / 100 * keyedNormal(organization.config.seed, 'work-luck', turn, employee.id)))
      const output = MONTHS_PER_TURN * employee.abilities.contributor * managerMultiplier * executiveMultiplier * luck
      teamOutput += output
      observe(employee, output)
    }
    if (manager) observe(manager, teamOutput)
    grossOutput += teamOutput
  }
  if (executive) observe(executive, grossOutput)
  return { grossOutput, observations }
}

export function generateExternalDepartures(state: SimulationState): ExternalDeparture[] {
  const config = state.organization.config, turn = state.turn + 1
  return state.organization.employees.flatMap((employee): ExternalDeparture[] => {
    if ((config.retirementEnabled ?? true) && ageAt(employee, turn) >= (config.retirementAge ?? 65)) return [{ kind: 'retirement', employeeId: employee.id }]
    return keyedUniform(config.seed, 'natural-departure', turn, employee.id) < quarterlyProbability(config.annualExitRate ?? .06)
      ? [{ kind: 'natural-departure', employeeId: employee.id }] : []
  })
}

export function advanceTurn(state: SimulationState): SimulationState {
  const { rivals, ...own } = state
  const companies = [own, ...(rivals ?? []).map((r) => r.simulation)]
  const resolved = companies.map((company) => resolveTurn(company, generateExternalDepartures(company)))
  return finishMarketTurn(resolved, rivals ?? [])
}

/** External facts are separate from decisions, allowing controlled scenario checks. */
export function resolveTurn(state: SimulationState, externalDepartures: readonly ExternalDeparture[]): SimulationState {
  const turn = state.turn + 1
  const organization = state.organization
  const { grossOutput, observations } = measurePerformance(organization, turn)
  const people = new Map(organization.employees.map((employee) => [employee.id, employee]))
  const positions = getPositions(organization).map((position) => ({ ...position }))
  const events: SimulationEvent[] = []
  const departures = [...state.departures]
  const promotedIds = new Set<string>()
  const departedIds = new Set<string>()

  const allDepartures = externalDepartures
  for (const external of [...allDepartures].sort((a, b) => a.employeeId < b.employeeId ? -1 : a.employeeId > b.employeeId ? 1 : 0)) {
    const employee = people.get(external.employeeId)
    const position = positions.find((slot) => slot.employeeId === external.employeeId)
    if (!employee || !position || departedIds.has(employee.id)) throw new Error(`退職対象の社員が重複しているか在籍していません: ${external.employeeId}`)
    position.employeeId = null
    people.delete(employee.id)
    departedIds.add(employee.id)
    const reason = external.kind === 'retirement' ? 'retirement' : external.kind === 'natural-departure' ? 'natural' : 'voluntary'
    departures.push({ employee, turn, reason, ...(external.offer ? { offer: external.offer } : {}) })
    events.push({ id: `${turn}:departure:${employee.id}`, turn, kind: 'departure', employee, positionId: position.id, reason, ...(external.offer ? { offer: external.offer } : {}) })
  }

  const promotionPositions = positions.filter((position) => position.role !== 'contributor')
    .sort((a, b) => ROLE_RANK[b.role] - ROLE_RANK[a.role] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  for (const position of promotionPositions) {
    if (position.employeeId) continue
    const lowerRole = LOWER_ROLE[position.role]!
    const candidates = observations.filter((observation) => observation.role === lowerRole
      && people.get(observation.employeeId)?.role === lowerRole && !promotedIds.has(observation.employeeId))
    const weights = promotionWeights(state.policy)
    const evidence = candidates.map((candidate) => {
      const person = people.get(candidate.employeeId)!
      const aggregate = aggregatePerformance(state.reports, candidate, state.policy.evaluationWindow ?? 1)
      const result = { ...observedCandidate(candidate, person.name), ...aggregate, totalScore: weights.performance * aggregate.performance }
      if (weights.aptitude > 0) {
        const estimatedAptitude = assessAptitude(organization.config.seed, turn, person, position.role, organization.config.aptitudeNoise ?? 0)
        return { ...result, estimatedAptitude, totalScore: weights.performance * result.performance + weights.aptitude * estimatedAptitude }
      }
      return result
    })
    const ordered = [...evidence].sort((a, b) => a.employeeId < b.employeeId ? -1 : 1)
    const winner = state.policy.promotion === 'random'
      ? ordered[Math.floor(keyedUniform(organization.config.seed, 'promotion-lottery', turn, position.id) * ordered.length)]
      : rankCandidates(evidence)[0]
    if (!winner) continue
    const before = people.get(winner.employeeId)!
    const fromPosition = positions.find((slot) => slot.employeeId === before.id)!
    const after: Employee = { ...before, role: position.role, teamId: position.teamId }
    fromPosition.employeeId = null
    position.employeeId = after.id
    people.set(after.id, after)
    promotedIds.add(after.id)
    events.push({ id: `${turn}:promotion:${after.id}`, turn, kind: 'promotion', employee: after,
      fromRole: before.role, fromTeamId: before.teamId, fromPositionId: fromPosition.id, positionId: position.id,
      observedScore: winner.performance, candidateCount: candidates.length, rule: state.policy.promotion, candidates: evidence, evaluationWindow: state.policy.evaluationWindow ?? 1, policy: { ...state.policy } })
  }

  const pendingHires = state.pendingHires.filter((hire) => hire.arrivalTurn > turn)
  for (const hire of state.pendingHires.filter((item) => item.arrivalTurn <= turn)) {
    const position = positions.find((slot) => slot.id === hire.positionId)
    if (!position || position.role !== 'contributor') throw new Error('採用対象の実務担当席が存在しません。')
    if (position.employeeId) continue
    const id = `${state.companyId === 'own' ? '' : state.companyId + ':'}H${turn}-${position.id}`
    if (people.has(id) || departures.some((record) => record.employee.id === id)) throw new Error('採用社員IDが重複しています。')
    const nameIndex = Math.floor(keyedUniform(organization.config.seed, 'hire-name', turn, position.id) * 144)
    const employee = createEmployee(organization.config, id, nameIndex, 'contributor', position.teamId, turn)
    people.set(id, employee)
    position.employeeId = id
    events.push({ id: `${turn}:hire:${id}`, turn, kind: 'hire', employee, positionId: position.id })
  }

  for (const position of positions.filter((slot) => !slot.employeeId)) {
    let pending = pendingHires.find((hire) => hire.positionId === position.id)
    if (position.role === 'contributor' && !pending) {
      pending = { positionId: position.id, requestedTurn: turn, arrivalTurn: nextHiringTurn(turn, organization.config) }
      pendingHires.push(pending)
    }
    events.push({ id: `${turn}:vacancy:${position.id}`, turn, kind: 'vacancy', positionId: position.id,
      role: position.role, teamId: position.teamId, arrivalTurn: pending?.arrivalTurn ?? null })
  }

  const nextOrganization: Organization = {
    ...organization,
    employees: [...people.values()],
    teams: organization.teams.map((team) => ({
      ...team,
      managerId: positions.find((position) => position.id === `${team.id}-manager`)!.employeeId,
      memberIds: team.memberIds.map((_, index) => positions.find((position) => position.id === `${team.id}-member-${index + 1}`)!.employeeId),
    })),
  }
  const financials: Financials = { grossOutput }
  const report: TurnReport = { ...financials, turn, headcountStart: organization.employees.length,
    headcountEnd: people.size, offers: [], incomingTransfers: 0,
    voluntaryDepartures: allDepartures.filter((item) => item.kind === 'voluntary-departure').length,
    naturalDepartures: allDepartures.filter((item) => item.kind === 'natural-departure').length,
    retirements: allDepartures.filter((item) => item.kind === 'retirement').length,
    graduateHires: events.filter((event) => event.kind === 'hire').length,
    highAbilityDepartures: allDepartures.filter((item) => item.kind === 'voluntary-departure' && organization.employees.find((person) => person.id === item.employeeId)?.highAbility).length,
    highAbilityPersonTurns: organization.employees.filter((person) => person.highAbility).length,
    averageKpi: observations.length ? observations.reduce((sum, item) => sum + item.score, 0) / observations.length : 0, employees: nextOrganization.employees,
    mismatchRate: people.size ? [...people.values()].filter((person) => getFitBand(getCurrentFit(person)) === 'low').length / people.size : 0,
    averageFit: people.size ? [...people.values()].reduce((sum, person) => sum + getCurrentFit(person), 0) / people.size : 0,
    vacancyCount: positions.filter((slot) => !slot.employeeId).length, observations, events }
  return {
    companyId: state.companyId, turn, policy: state.policy, policyTimeline: state.policyTimeline, initialOrganization: state.initialOrganization, organization: nextOrganization, pendingHires, departures, reports: [...state.reports, report],
    totals: { grossOutput: state.totals.grossOutput + financials.grossOutput },
  }
}
