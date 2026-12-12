import { employeeName } from './initialize'
import { getCurrentFit, getFitBand, nextHiringTurn, type Employee, type Organization, type Role } from '../domain/organization'
import { promotionWeights } from '../domain/policy'
import type { CareerProspect, CompanyTrend, MarketCompany, SimulationState, SimulationEvent, TransferDecision } from '../domain/simulation'
import { createSimulation, getPositions, measurePerformance } from './turn'
import { keyedUniform } from './random'
import { companyName, RIVAL_STRATEGIES } from './strategies'
const NEXT_ROLE: Partial<Record<Role, Role>> = { contributor: 'manager', manager: 'executive' }

/** Expected evaluation with fixed abilities; measurement errors have mean zero before clipping. */
export function careerScore(employee: Employee, company: SimulationState): number {
  if (!NEXT_ROLE[employee.role]) return 0
  if (company.policy.promotion === 'random') return 50
  const w = promotionWeights(company.policy)
  return w.performance * employee.abilities[employee.role] + w.aptitude * employee.abilities[NEXT_ROLE[employee.role]!]
}

/** Build sorted score distributions once for the frozen quarterly market snapshot. */
export function prospectEvaluator(companies: readonly SimulationState[]) {
  const indexes = companies.map((company) => {
    const scores = new Map<Role, number[]>()
    const ids = new Map(company.organization.employees.map((p) => [p.id, p]))
    const vacancies = new Map<Role, number>()
    for (const p of company.organization.employees) { const values = scores.get(p.role) ?? []; values.push(careerScore(p, company)); scores.set(p.role, values) }
    for (const values of scores.values()) values.sort((a, b) => a - b)
    for (const p of getPositions(company.organization)) if (!p.employeeId) vacancies.set(p.role, (vacancies.get(p.role) ?? 0) + 1)
    return { company, scores, ids, vacancies }
  })
  const bound = (values: number[], value: number) => { let lo = 0, hi = values.length; while (lo < hi) { const mid = (lo + hi) >>> 1; if (values[mid]! < value) lo = mid + 1; else hi = mid } return lo }
  return (employee: Employee): CareerProspect[] => indexes.map(({ company, scores, ids, vacancies }) => {
    const values = scores.get(employee.role) ?? [], score = careerScore(employee, company)
    const self = ids.get(employee.id)?.role === employee.role ? 1 : 0
    const lower = bound(values, score - 1e-9), upper = bound(values, score + 1e-9)
    const equal = upper - lower - self, candidateCount = values.length - self + 1
    const outlook = !NEXT_ROLE[employee.role] ? 0 : company.organization.config.mobilityBasis === 'score' ? score : 100 * (lower + (equal + 1) / 2) / candidateCount
    return { companyId: company.companyId, companyName: companyName(company.companyId), score, outlook, candidateCount, rank: values.length - upper + 1, vacancies: vacancies.get(employee.role) ?? 0 }
  })
}
/** Midrank percentile is an outlook index, not a calibrated promotion probability. */
export function careerProspects(employee: Employee, companies: readonly SimulationState[]): CareerProspect[] {
  return prospectEvaluator(companies)(employee)
}

export function initialPoint(state: SimulationState): CompanyTrend {
  const people = state.initialOrganization.employees
  return { turn: 0, output: 0, quarterlyOutput: 0, outputIndex: 100, fit: people.length ? people.reduce((s, p) => s + getCurrentFit(p), 0) / people.length : null, headcount: people.length, turnover: null, incoming: 0, outgoing: 0 }
}
export function trendPoint(state: SimulationState): CompanyTrend {
  const r = state.reports.at(-1)!
  const baseline = measurePerformance({ ...state.initialOrganization, config: { ...state.initialOrganization.config, workLuck: 0 } }).grossOutput
  return { turn: r.turn, output: state.totals.grossOutput, quarterlyOutput: r.grossOutput, outputIndex: baseline ? 100 * r.grossOutput / baseline : 0, fit: r.headcountEnd ? r.averageFit : null, headcount: r.headcountEnd, turnover: r.headcountStart ? 100 * r.voluntaryDepartures / r.headcountStart : null, incoming: r.incomingTransfers, outgoing: r.voluntaryDepartures }
}
export function createRivals(organization: Organization): MarketCompany[] {
  return RIVAL_STRATEGIES.map((strategy) => {
    const employeeId = (id: string | null) => id ? `${strategy.id}:${id}` : null
    const initial: Organization = { ...organization, employees: organization.employees.map((p, index) => {
      const id = employeeId(p.id)!
      return { ...p, id, name: employeeName(id, index) }
    }), teams: organization.teams.map((t) => ({ ...t, managerId: employeeId(t.managerId), memberIds: t.memberIds.map(employeeId) })) }
    const simulation = createSimulation(initial, strategy.policy, strategy.id, false)
    return { id: strategy.id, simulation, history: [initialPoint(simulation)] }
  })
}

/** Freeze preferences before matching; each person can move at most once per turn. */
export function matchTransfers(companies: readonly SimulationState[], assignments?: readonly TransferDecision[]): SimulationState[] {
  const ordered = [...companies].sort((a, b) => a.companyId.localeCompare(b.companyId))
  const mutable = new Map(ordered.map((state) => [state.companyId, { state, people: new Map(state.organization.employees.map((p) => [p.id, p])), positions: getPositions(state.organization).map((p) => ({ ...p })), decisions: [] as TransferDecision[], events: [...state.reports.at(-1)!.events.filter((e) => e.kind !== 'vacancy')] as SimulationEvent[], departures: [...state.departures] }]))
  const moved = new Set<string>()
  const move = (offer: TransferDecision, vacancy: { id: string; employeeId: string | null; teamId: string | null }) => {
    const target = mutable.get(offer.toCompany)!
    const destination = target.state
    const origin = mutable.get(offer.fromCompany)!
    const person = origin.people.get(offer.employeeId)!
    const oldPosition = origin.positions.find((p) => p.employeeId === person.id)!
    const transferred = { ...person, teamId: vacancy.teamId }
    oldPosition.employeeId = null
    vacancy.employeeId = person.id
    origin.people.delete(person.id)
    target.people.set(person.id, transferred)
    offer.accepted = true
    origin.departures.push({ employee: person, turn: destination.turn, reason: 'voluntary', offer })
    origin.events.push({ id: `${destination.turn}:departure:${person.id}`, turn: destination.turn, kind: 'departure', employee: person, positionId: oldPosition.id, reason: 'voluntary', offer })
    target.events.push({ id: `${destination.turn}:transfer:${person.id}`, turn: destination.turn, kind: 'transfer', employee: transferred, positionId: vacancy.id, offer })
    moved.add(person.id)
  }
  if (assignments) {
    // A separate employee search has already cleared these seats in wave order.
    for (const assignment of assignments) {
      const offer = { ...assignment }
      const source = mutable.get(offer.fromCompany)!
      const person = source.people.get(offer.employeeId)
      const vacancy = mutable.get(offer.toCompany)?.positions.find(p => !p.employeeId && p.role === person?.role)
      if (!person || !vacancy || offer.fromCompany === offer.toCompany || moved.has(offer.employeeId)) throw new Error('転職先と空席が一致しません。')
      source.decisions.push(offer)
      move(offer,vacancy)
    }
  } else {
    const prospectsFor = prospectEvaluator(ordered)
    const marketSeed = ordered[0]?.organization.config.seed ?? ''
    const vacancyOrder = [...ordered].sort((a, b) => keyedUniform(marketSeed, 'market-order', a.turn, a.companyId) - keyedUniform(marketSeed, 'market-order', b.turn, b.companyId) || a.companyId.localeCompare(b.companyId))
    const proposals: TransferDecision[] = []
    for (const source of ordered) {
      const config = source.organization.config
      const changed = new Set(source.reports.at(-1)!.events.flatMap((e) => e.kind === 'promotion' || e.kind === 'hire' ? [e.employee.id] : []))
      for (const person of [...source.organization.employees].sort((a, b) => a.id.localeCompare(b.id))) {
        if (!NEXT_ROLE[person.role] || changed.has(person.id) || keyedUniform(config.seed, 'consider-transfer', source.turn, person.id) >= (config.mobilityRate ?? .15)) continue
        const prospects = prospectsFor(person)
        const current = prospects.find((p) => p.companyId === source.companyId)!
        const maximum = Math.max(...prospects.map((p) => p.outlook))
        if (maximum - current.outlook <= (config.mobilityThreshold ?? 0) + 1e-9) continue
        const tied = prospects.filter((p) => Math.abs(p.outlook - maximum) < 1e-9)
        const best = tied[Math.floor(keyedUniform(config.seed, 'transfer-target-tie', source.turn, person.id) * tied.length)]!
        const decision: TransferDecision = { employeeId: person.id, turn: source.turn, fromCompany: source.companyId, toCompany: best.companyId, fromName: companyName(source.companyId), toName: best.companyName, currentOutlook: current.outlook, targetOutlook: best.outlook, advantage: best.outlook - current.outlook, accepted: false }
        proposals.push(decision)
        mutable.get(source.companyId)!.decisions.push(decision)
      }
    }
    let progress = true
    while (progress) {
      progress = false
      for (const destination of vacancyOrder) {
        const target = mutable.get(destination.companyId)!
        for (const vacancy of target.positions.filter((p) => !p.employeeId).sort((a, b) => a.id.localeCompare(b.id))) {
          const eligible = proposals.filter((p) => p.toCompany === destination.companyId && !moved.has(p.employeeId) && mutable.get(p.fromCompany)!.people.get(p.employeeId)?.role === vacancy.role)
          const value = (p: TransferDecision) => (destination.organization.config.transferHiring ?? 'current') === 'current'
            ? mutable.get(p.fromCompany)!.people.get(p.employeeId)!.abilities[vacancy.role]
            : destination.policy.promotion === 'random' ? keyedUniform(destination.organization.config.seed, 'transfer-lottery', destination.turn, vacancy.id, p.employeeId) : careerScore(mutable.get(p.fromCompany)!.people.get(p.employeeId)!, destination)
          eligible.sort((a, b) => value(b) - value(a) || a.employeeId.localeCompare(b.employeeId))
          const offer = eligible[0]
          if (!offer) continue
          move(offer,vacancy)
          progress = true
        }
      }
    }
  }
  return companies.map((company) => {
    const { state, people, positions, decisions, events, departures } = mutable.get(company.companyId)!
    const pendingHires = state.pendingHires.filter((h) => positions.some((p) => p.id === h.positionId && !p.employeeId))
    for (const position of positions.filter((p) => !p.employeeId)) {
      let hire = pendingHires.find((h) => h.positionId === position.id)
      if (!hire && position.role === 'contributor') { hire = { positionId: position.id, requestedTurn: state.turn, arrivalTurn: nextHiringTurn(state.turn, state.organization.config) }; pendingHires.push(hire) }
      events.push({ id: `${state.turn}:vacancy:${position.id}`, turn: state.turn, kind: 'vacancy', positionId: position.id, role: position.role, teamId: position.teamId, arrivalTurn: hire?.arrivalTurn ?? null })
    }
    const employees = [...people.values()]
    const organization = { ...state.organization, employees, teams: state.organization.teams.map((t) => ({ ...t, managerId: positions.find((p) => p.id === `${t.id}-manager`)!.employeeId, memberIds: t.memberIds.map((_, i) => positions.find((p) => p.id === `${t.id}-member-${i + 1}`)!.employeeId) })) }
    const outgoing = decisions.filter((p) => p.accepted)
    const report = { ...state.reports.at(-1)!, employees, events, offers: decisions, headcountEnd: employees.length, incomingTransfers: events.filter((e) => e.kind === 'transfer').length, voluntaryDepartures: outgoing.length, highAbilityDepartures: outgoing.filter((p) => state.organization.employees.find((e) => e.id === p.employeeId)?.highAbility).length, vacancyCount: positions.filter((p) => !p.employeeId).length, averageFit: employees.length ? employees.reduce((s, p) => s + getCurrentFit(p), 0) / employees.length : 0, mismatchRate: employees.length ? employees.filter((p) => getFitBand(getCurrentFit(p)) === 'low').length / employees.length : 0 }
    return { ...state, organization, pendingHires, departures, reports: [...state.reports.slice(0, -1), report] }
  })
}
export function finishMarketTurn(companies: readonly SimulationState[], previous: readonly MarketCompany[], assignments?: readonly TransferDecision[]): SimulationState {
  if (!previous.length) return companies[0]!
  const [own, ...rivals] = matchTransfers(companies, assignments)
  return { ...own!, rivals: rivals.map((state) => ({ id: state.companyId, simulation: { ...state, reports: state.reports.slice(-12), departures: state.departures.slice(-100) }, history: [...previous.find((r) => r.id === state.companyId)!.history, trendPoint(state)] })) }
}
