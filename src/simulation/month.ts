import { getCurrentFit, getFitBand } from '../domain/organization'
import type { Employee, Organization, Role } from '../domain/organization'
import type { ExternalDeparture, Financials, MonthlyReport, PerformanceObservation, Position, SimulationEvent, SimulationState, TimeAllocation, Compensation } from '../domain/simulation'
import { DEFAULT_POLICY, learningRewardShare, promotionWeights, type Policy } from '../domain/policy'
import { createEmployee, createOrganization } from './initialize'
import { compensate } from './compensation'
import { decideOffer, marketOffers } from './market'
import { BASE_SALARY, updateWellbeing } from './wellbeing'
import { allocateTime } from './allocation'
import { developEmployee } from './development'
import { aggregatePerformance, estimateGrowth } from './evaluation'
import { ASSESSMENT_COST, assessAptitude, observedCandidate, rankCandidates } from './assessment'
import { keyedNormal, keyedUniform } from './random'

export const MONTHLY_DEPARTURE_RATE = 1 - (1 - 0.06) ** (1 / 12)
export const SALARY: Readonly<Record<Role, number>> = BASE_SALARY
export const HIRING_COST = 40
const ZERO_FINANCIALS: Financials = { grossOutput: 0, payroll: 0, bonusPay: 0, specialistPay: 0, hiringCost: 0, assessmentCost: 0, trainingCost: 0, totalCost: 0, netOutput: 0 }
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

export function createSimulation(organization: Organization = createOrganization(), policy: Policy = DEFAULT_POLICY): SimulationState {
  if (![1, 3, 12].includes(policy.evaluationWindow ?? 1)) throw new RangeError('評価期間は1・3・12か月から選んでください。')
  if (!Number.isFinite(policy.trainingTime ?? 0) || (policy.trainingTime ?? 0) < 0 || (policy.trainingTime ?? 0) > .5) throw new RangeError('研修時間は0〜50%で指定してください。')
  if (!Number.isFinite(policy.salaryMultiplier ?? 1) || (policy.salaryMultiplier ?? 1) < .5 || (policy.salaryMultiplier ?? 1) > 3) throw new RangeError('基本給与倍率は0.5〜3で指定してください。')
  if (!Number.isFinite(policy.performanceBonus ?? 0) || (policy.performanceBonus ?? 0) < 0 || (policy.performanceBonus ?? 0) > 1) throw new RangeError('実績連動報酬は0〜100%で指定してください。')
  for (const [label, value, max] of [['専門職の認定基準', policy.specialistThreshold ?? 70, 100], ['専門職給与プレミアム', policy.specialistPremium ?? .3, 1]] as const) if (!Number.isFinite(value) || value < 0 || value > max) throw new RangeError(`${label}が範囲外です。`)
  promotionWeights(policy)
  learningRewardShare(policy)
  return { policyTimeline: [{ month: 0, policy: { ...policy } }], month: 0, organization, initialOrganization: organization, policy: { ...policy }, pendingHires: [], departures: [], reports: [], totals: { ...ZERO_FINANCIALS } }
}

/** Only observed current-role performance enters selection; no potential abilities. */
export function selectPromotionCandidate(candidates: readonly PerformanceObservation[]): PerformanceObservation | undefined {
  return [...candidates].sort((a, b) => b.score - a.score || (a.employeeId < b.employeeId ? -1 : a.employeeId > b.employeeId ? 1 : 0))[0]
}

export function measurePerformance(organization: Organization, month = 1, allocations: readonly TimeAllocation[] = [], policy: Policy = DEFAULT_POLICY): { grossOutput: number; payroll: number; observations: PerformanceObservation[]; compensation: Compensation[] } {
  const people = new Map(organization.employees.map((employee) => [employee.id, employee]))
  const executive = organization.employees.find((employee) => employee.role === 'executive')
  const workingTime = (id: string) => allocations.find((item) => item.employeeId === id)?.work ?? 1
  const executiveMultiplier = executive ? workingTime(executive.id) === 1 ? 0.9 + 0.2 * executive.abilities.executive / 100 : 0.85 + (0.05 + 0.2 * executive.abilities.executive / 100) * workingTime(executive.id) : 0.85
  const observations: PerformanceObservation[] = []
  const observe = (employeeId: string, role: Role, output: number, rawScore: number) => {
    const allocation = allocations.find((item) => item.employeeId === employeeId)
    const bonus = allocation ? 100 * learningRewardShare(policy) * (allocation.learning + allocation.gaming) : 0
    const kpi = Math.min(100, Math.max(0, rawScore + bonus))
    observations.push({ employeeId, role, output, rawScore, kpi, score: Math.min(100, Math.max(0, kpi + (organization.config.performanceNoise ?? 0) * keyedNormal(organization.config.seed, 'performance-measurement', month, employeeId, role))) })
  }
  let grossOutput = 0
  let contributorCapacity = 0
  for (const team of organization.teams) {
    const manager = team.managerId ? people.get(team.managerId) : undefined
    const managerMultiplier = manager ? workingTime(manager.id) === 1 ? 0.8 + 0.4 * manager.abilities.manager / 100 : 0.75 + (0.05 + 0.4 * manager.abilities.manager / 100) * workingTime(manager.id) : 0.75
    let teamOutput = 0
    contributorCapacity += team.memberIds.length
    for (const id of team.memberIds) {
      const employee = id ? people.get(id) : undefined
      if (!employee) continue
      const luck = Math.min(2, Math.max(0, 1 + (organization.config.workLuck ?? 0) / 100 * keyedNormal(organization.config.seed, 'work-luck', month, employee.id)))
      const output = employee.abilities.contributor * managerMultiplier * executiveMultiplier * luck * workingTime(employee.id)
      teamOutput += output
      observe(employee.id, 'contributor', output, output / 1.32)
    }
    if (manager) observe(manager.id, 'manager', teamOutput, team.memberIds.length ? teamOutput / (team.memberIds.length * 1.32) : 0)
    grossOutput += teamOutput
  }
  if (executive) observe(executive.id, 'executive', grossOutput, contributorCapacity ? grossOutput / (contributorCapacity * 1.32) : 0)
  const compensation = organization.employees.map((person) => compensate(person, observations.find((item) => item.employeeId === person.id)?.score, policy))
  const payroll = compensation.reduce((total, item) => total + item.totalPay, 0)
  return { grossOutput, payroll, observations, compensation }
}

export function generateExternalDepartures(state: SimulationState): ExternalDeparture[] {
  return state.organization.employees
    .filter((employee) => keyedUniform(state.organization.config.seed, 'natural-departure', state.month + 1, employee.id) < MONTHLY_DEPARTURE_RATE)
    .map((employee) => ({ kind: 'natural-departure', employeeId: employee.id }))
}

export function advanceMonth(state: SimulationState): SimulationState {
  return resolveMonth(state, generateExternalDepartures(state))
}

/** External facts are separate from decisions, allowing controlled scenario checks. */
export function resolveMonth(state: SimulationState, externalDepartures: readonly ExternalDeparture[]): SimulationState {
  const month = state.month + 1
  const organization = state.organization
  const allocations = allocateTime(organization, state.policy, state.reports)
  const trainingCost = allocations.reduce((sum, item) => sum + item.trainingCost, 0)
  const { grossOutput, payroll, observations, compensation } = measurePerformance(organization, month, allocations, state.policy)
  const people = new Map(organization.employees.map((employee) => [employee.id, employee]))
  for (const person of organization.employees) people.set(person.id, updateWellbeing(person, observations.find((item) => item.employeeId === person.id)?.score, compensation.find((item) => item.employeeId === person.id)!.totalPay, month))
  const positions = getPositions(organization).map((position) => ({ ...position }))
  const events: SimulationEvent[] = []
  const departures = [...state.departures]
  let assessmentCost = 0
  const promotedIds = new Set<string>()
  const departedIds = new Set<string>()

  const naturalIds = new Set(externalDepartures.map((item) => item.employeeId))
  const offers = marketOffers(organization, month).filter((offer) => !naturalIds.has(offer.employeeId)).map((offer) => decideOffer(people.get(offer.employeeId)!, offer, organization.config.switchingCost ?? 10))
  const allDepartures: ExternalDeparture[] = [...externalDepartures, ...offers.filter((offer) => offer.accepted).map((offer): ExternalDeparture => ({ kind: 'voluntary-departure', employeeId: offer.employeeId, offer }))]
  for (const external of [...allDepartures].sort((a, b) => a.employeeId < b.employeeId ? -1 : a.employeeId > b.employeeId ? 1 : 0)) {
    const employee = people.get(external.employeeId)
    const position = positions.find((slot) => slot.employeeId === external.employeeId)
    if (!employee || !position || departedIds.has(employee.id)) throw new Error(`退職対象の社員が重複しているか在籍していません: ${external.employeeId}`)
    position.employeeId = null
    people.delete(employee.id)
    departedIds.add(employee.id)
    const reason = external.kind === 'natural-departure' ? 'natural' : 'voluntary'
    departures.push({ employee, month, reason, ...(external.offer ? { offer: external.offer } : {}) })
    events.push({ id: `${month}:departure:${employee.id}`, month, kind: 'departure', employee, positionId: position.id, reason, ...(external.offer ? { offer: external.offer } : {}) })
  }

  const promotionPositions = positions.filter((position) => position.role !== 'contributor')
    .sort((a, b) => ROLE_RANK[b.role] - ROLE_RANK[a.role] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  for (const position of promotionPositions) {
    if (position.employeeId) continue
    const lowerRole = LOWER_ROLE[position.role]!
    const candidates = observations.filter((observation) => observation.role === lowerRole
      && people.get(observation.employeeId)?.role === lowerRole && !promotedIds.has(observation.employeeId) && (!people.get(observation.employeeId)?.specialist || (people.get(observation.employeeId)?.preferences?.promotion ?? 1/3) >= (people.get(observation.employeeId)?.preferences?.specialty ?? 1/3)))
    const weights = promotionWeights(state.policy)
    const evidence = candidates.map((candidate) => {
      const person = people.get(candidate.employeeId)!
      const aggregate = aggregatePerformance(state.reports, candidate, state.policy.evaluationWindow ?? 1)
      const growth = estimateGrowth(state.reports, candidate)
      const result = { ...observedCandidate(candidate, person.name), ...aggregate, ...growth, totalScore: weights.performance * aggregate.performance + weights.growth * growth.estimatedGrowth }
      if (weights.aptitude > 0) {
        const estimatedAptitude = assessAptitude(organization.config.seed, month, person, position.role, organization.config.aptitudeNoise ?? 10)
        assessmentCost += ASSESSMENT_COST
        return { ...result, estimatedAptitude, totalScore: weights.performance * result.performance + weights.aptitude * estimatedAptitude + weights.growth * growth.estimatedGrowth }
      }
      return result
    })
    const ordered = [...evidence].sort((a, b) => a.employeeId < b.employeeId ? -1 : 1)
    const winner = state.policy.promotion === 'random'
      ? ordered[Math.floor(keyedUniform(organization.config.seed, 'promotion-lottery', month, position.id) * ordered.length)]
      : rankCandidates(evidence)[0]
    if (!winner) continue
    const before = people.get(winner.employeeId)!
    const fromPosition = positions.find((slot) => slot.employeeId === before.id)!
    const after: Employee = { ...before, promotionMisses: 0, lastPromotionMonth: month, role: position.role, teamId: position.teamId }
    fromPosition.employeeId = null
    position.employeeId = after.id
    people.set(after.id, after)
    promotedIds.add(after.id)
    for (const candidate of candidates) if (candidate.employeeId !== after.id) { const missed = people.get(candidate.employeeId)!; people.set(missed.id, { ...missed, promotionMisses: (missed.promotionMisses ?? 0) + 1 }) }
    events.push({ id: `${month}:promotion:${after.id}`, month, kind: 'promotion', employee: after,
      fromRole: before.role, fromTeamId: before.teamId, fromPositionId: fromPosition.id, positionId: position.id,
      observedScore: winner.performance, candidateCount: candidates.length, rule: state.policy.promotion, candidates: evidence, evaluationWindow: state.policy.evaluationWindow ?? 1, policy: { ...state.policy } })
  }

  if (state.policy.specialistEnabled) for (const observation of observations) {
    const person = people.get(observation.employeeId)
    if (!person || person.role !== 'contributor' || person.specialist || promotedIds.has(person.id)) continue
    const { performance } = aggregatePerformance(state.reports, observation, state.policy.evaluationWindow ?? 1)
    if (performance < (state.policy.specialistThreshold ?? 70)) continue
    const specialist: Employee = { ...person, specialist: true }
    people.set(person.id, specialist)
    events.push({ id: `${month}:specialist:${person.id}`, month, kind: 'specialist', employee: specialist, observedScore: performance, threshold: state.policy.specialistThreshold ?? 70, premium: state.policy.specialistPremium ?? .3 })
  }

  const pendingHires = state.pendingHires.filter((hire) => hire.arrivalMonth > month)
  let hiringCost = 0
  for (const hire of state.pendingHires.filter((item) => item.arrivalMonth <= month)) {
    const position = positions.find((slot) => slot.id === hire.positionId)
    if (!position || position.role !== 'contributor') throw new Error('採用対象の実務担当席が存在しません。')
    if (position.employeeId) continue
    const id = `H${month}-${position.id}`
    if (people.has(id) || departures.some((record) => record.employee.id === id)) throw new Error('採用社員IDが重複しています。')
    const nameIndex = Math.floor(keyedUniform(organization.config.seed, 'hire-name', month, position.id) * 144)
    const employee = createEmployee(organization.config, id, nameIndex, 'contributor', position.teamId)
    people.set(id, employee)
    position.employeeId = id
    hiringCost += HIRING_COST
    events.push({ id: `${month}:hire:${id}`, month, kind: 'hire', employee, positionId: position.id, cost: HIRING_COST })
  }

  for (const position of positions.filter((slot) => !slot.employeeId)) {
    let pending = pendingHires.find((hire) => hire.positionId === position.id)
    if (position.role === 'contributor' && !pending) {
      pending = { positionId: position.id, requestedMonth: month, arrivalMonth: month + 1 }
      pendingHires.push(pending)
    }
    events.push({ id: `${month}:vacancy:${position.id}`, month, kind: 'vacancy', positionId: position.id,
      role: position.role, teamId: position.teamId, arrivalMonth: pending?.arrivalMonth ?? null })
  }

  for (const before of organization.employees) {
    const current = people.get(before.id)
    if (current) {
      const allocation = allocations.find((item) => item.employeeId === before.id)!
      const currentExposure = allocation.work + 4 * allocation.learning + (allocation.trainingRole === before.role ? 4 * allocation.training : 0)
      let developed = developEmployee(current, before.role, organization.config, currentExposure)
      if (allocation.trainingRole !== before.role) developed = developEmployee(developed, allocation.trainingRole, organization.config, 4 * allocation.training)
      people.set(before.id, developed)
    }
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
  const financials: Financials = { grossOutput, payroll, bonusPay: compensation.reduce((sum, item) => sum + item.performancePay, 0), specialistPay: compensation.reduce((sum, item) => sum + item.specialistPay, 0), hiringCost, assessmentCost, trainingCost, totalCost: payroll + hiringCost + assessmentCost + trainingCost, netOutput: grossOutput - payroll - hiringCost - assessmentCost - trainingCost }
  const report: MonthlyReport = { ...financials, month, headcountStart: organization.employees.length,
    headcountEnd: people.size, offers,
    voluntaryDepartures: allDepartures.filter((item) => item.kind === 'voluntary-departure').length,
    naturalDepartures: allDepartures.filter((item) => item.kind === 'natural-departure').length,
    highAbilityDepartures: allDepartures.filter((item) => item.kind === 'voluntary-departure' && organization.employees.find((person) => person.id === item.employeeId)?.highAbility).length,
    highAbilityPersonMonths: organization.employees.filter((person) => person.highAbility).length,
    averageSatisfaction: people.size ? [...people.values()].reduce((sum, person) => sum + (person.satisfaction ?? 65), 0) / people.size : 0, averageKpi: observations.length ? observations.reduce((sum, item) => sum + item.score, 0) / observations.length : 0, employees: nextOrganization.employees, allocations, compensation,
    mismatchRate: people.size ? [...people.values()].filter((person) => getFitBand(getCurrentFit(person)) === 'low').length / people.size : 0,
    averageFit: people.size ? [...people.values()].reduce((sum, person) => sum + getCurrentFit(person), 0) / people.size : 0,
    vacancyCount: positions.filter((slot) => !slot.employeeId).length, observations, events }
  return {
    month, policy: state.policy, policyTimeline: state.policyTimeline, initialOrganization: state.initialOrganization, organization: nextOrganization, pendingHires, departures, reports: [...state.reports, report],
    totals: {
      grossOutput: state.totals.grossOutput + financials.grossOutput,
      payroll: state.totals.payroll + financials.payroll,
      bonusPay: state.totals.bonusPay + financials.bonusPay,
      specialistPay: state.totals.specialistPay + financials.specialistPay,
      hiringCost: state.totals.hiringCost + financials.hiringCost,
      assessmentCost: state.totals.assessmentCost + financials.assessmentCost,
      trainingCost: state.totals.trainingCost + financials.trainingCost,
      totalCost: state.totals.totalCost + financials.totalCost,
      netOutput: state.totals.netOutput + financials.netOutput,
    },
  }
}
