// Research copy of src/simulation/market.ts. Only hiring selection is separated from promotion policy.
import { getCurrentFit, getFitBand, type Employee, type Organization, type Role } from '../../../src/domain/organization'
import { promotionWeights } from '../../../src/domain/policy'
import type { CareerProspect, CompanyTrend, MarketCompany, SimulationState, SimulationEvent, TransferDecision } from '../../../src/domain/simulation'
import { createSimulation, getPositions, measurePerformance } from '../../../src/simulation/month'
import { keyedUniform } from '../../../src/simulation/random'
import { companyName, RIVAL_STRATEGIES } from '../../../src/simulation/strategies'
const NEXT_ROLE: Partial<Record<Role, Role>> = { contributor: 'manager', manager: 'executive' }

/** Expected evaluation with fixed abilities; measurement errors have mean zero before clipping. */
export function careerScore(employee: Employee, company: SimulationState): number {
  if (!NEXT_ROLE[employee.role]) return 0
  if (company.policy.promotion === 'random') return 50
  const w = promotionWeights(company.policy)
  return w.performance * employee.abilities[employee.role] + w.aptitude * employee.abilities[NEXT_ROLE[employee.role]!]
}

/** Build sorted score distributions once for the frozen monthly market snapshot. */
function prospectEvaluator(companies: readonly SimulationState[]) {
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
  return { month: 0, output: 0, monthlyOutput: 0, outputIndex: 100, fit: people.length ? people.reduce((s, p) => s + getCurrentFit(p), 0) / people.length : null, headcount: people.length, turnover: null, incoming: 0, outgoing: 0 }
}
export function trendPoint(state: SimulationState): CompanyTrend {
  const r = state.reports.at(-1)!
  const baseline = measurePerformance({ ...state.initialOrganization, config: { ...state.initialOrganization.config, workLuck: 0 } }).grossOutput
  return { month: r.month, output: state.totals.grossOutput, monthlyOutput: r.grossOutput, outputIndex: baseline ? 100 * r.grossOutput / baseline : 0, fit: r.headcountEnd ? r.averageFit : null, headcount: r.headcountEnd, turnover: r.headcountStart ? 100 * r.voluntaryDepartures / r.headcountStart : null, incoming: r.incomingTransfers, outgoing: r.voluntaryDepartures }
}
export function createRivals(organization: Organization): MarketCompany[] {
  return RIVAL_STRATEGIES.map((strategy) => {
    const employeeId = (id: string | null) => id ? `${strategy.id}:${id}` : null
    const initial: Organization = { ...organization, employees: organization.employees.map((p) => ({ ...p, id: employeeId(p.id)! })), teams: organization.teams.map((t) => ({ ...t, managerId: employeeId(t.managerId), memberIds: t.memberIds.map(employeeId) })) }
    const simulation = createSimulation(initial, strategy.policy, strategy.id, false)
    return { id: strategy.id, simulation, history: [initialPoint(simulation)] }
  })
}

/** Freeze preferences before matching; each person can move at most once per month. */
export function matchTransfers(companies: readonly SimulationState[], hiring: 'current' | 'linked' = 'linked'): SimulationState[] {
  const ordered = [...companies].sort((a, b) => a.companyId.localeCompare(b.companyId))
  const mutable = new Map(ordered.map((state) => [state.companyId, { state, people: new Map(state.organization.employees.map((p) => [p.id, p])), positions: getPositions(state.organization).map((p) => ({ ...p })), decisions: [] as TransferDecision[], events: [...state.reports.at(-1)!.events.filter((e) => e.kind !== 'vacancy')] as SimulationEvent[], departures: [...state.departures] }]))
  const prospectsFor = prospectEvaluator(ordered)
  const marketSeed = ordered[0]?.organization.config.seed ?? ''
  const vacancyOrder = [...ordered].sort((a, b) => keyedUniform(marketSeed, 'market-order', a.month, a.companyId) - keyedUniform(marketSeed, 'market-order', b.month, b.companyId) || a.companyId.localeCompare(b.companyId))
  const proposals: TransferDecision[] = []
  for (const source of ordered) {
    const config = source.organization.config
    const changed = new Set(source.reports.at(-1)!.events.flatMap((e) => e.kind === 'promotion' || e.kind === 'hire' ? [e.employee.id] : []))
    for (const person of [...source.organization.employees].sort((a, b) => a.id.localeCompare(b.id))) {
      if (!NEXT_ROLE[person.role] || changed.has(person.id) || keyedUniform(config.seed, 'consider-transfer', source.month, person.id) >= (config.mobilityRate ?? 1)) continue
      const prospects = prospectsFor(person)
      const current = prospects.find((p) => p.companyId === source.companyId)!
      const maximum = Math.max(...prospects.map((p) => p.outlook))
      if (maximum - current.outlook <= (config.mobilityThreshold ?? 0) + 1e-9) continue
      const tied = prospects.filter((p) => Math.abs(p.outlook - maximum) < 1e-9)
      const best = tied[Math.floor(keyedUniform(config.seed, 'transfer-target-tie', source.month, person.id) * tied.length)]!
      const decision: TransferDecision = { employeeId: person.id, month: source.month, fromCompany: source.companyId, toCompany: best.companyId, fromName: companyName(source.companyId), toName: best.companyName, currentOutlook: current.outlook, targetOutlook: best.outlook, advantage: best.outlook - current.outlook, accepted: false }
      proposals.push(decision)
      mutable.get(source.companyId)!.decisions.push(decision)
    }
  }
  const moved = new Set<string>()
  let progress = true
  while (progress) {
    progress = false
    for (const destination of vacancyOrder) {
      const target = mutable.get(destination.companyId)!
      for (const vacancy of target.positions.filter((p) => !p.employeeId).sort((a, b) => a.id.localeCompare(b.id))) {
        const eligible = proposals.filter((p) => p.toCompany === destination.companyId && !moved.has(p.employeeId) && mutable.get(p.fromCompany)!.people.get(p.employeeId)?.role === vacancy.role)
        const value = (p: TransferDecision) => hiring === 'current' ? mutable.get(p.fromCompany)!.people.get(p.employeeId)!.abilities[vacancy.role] : destination.policy.promotion === 'random' ? keyedUniform(destination.organization.config.seed, 'transfer-lottery', destination.month, vacancy.id, p.employeeId) : careerScore(mutable.get(p.fromCompany)!.people.get(p.employeeId)!, destination)
        eligible.sort((a, b) => value(b) - value(a) || a.employeeId.localeCompare(b.employeeId))
        const offer = eligible[0]
        if (!offer) continue
        const origin = mutable.get(offer.fromCompany)!
        const person = origin.people.get(offer.employeeId)!
        const oldPosition = origin.positions.find((p) => p.employeeId === person.id)!
        const transferred = { ...person, teamId: vacancy.teamId }
        oldPosition.employeeId = null
        vacancy.employeeId = person.id
        origin.people.delete(person.id)
        target.people.set(person.id, transferred)
        offer.accepted = true
        origin.departures.push({ employee: person, month: destination.month, reason: 'voluntary', offer })
        origin.events.push({ id: `${destination.month}:departure:${person.id}`, month: destination.month, kind: 'departure', employee: person, positionId: oldPosition.id, reason: 'voluntary', offer })
        target.events.push({ id: `${destination.month}:transfer:${person.id}`, month: destination.month, kind: 'transfer', employee: transferred, positionId: vacancy.id, offer })
        moved.add(person.id)
        progress = true
      }
    }
  }
  return companies.map((company) => {
    const { state, people, positions, decisions, events, departures } = mutable.get(company.companyId)!
    const pendingHires = state.pendingHires.filter((h) => positions.some((p) => p.id === h.positionId && !p.employeeId))
    for (const position of positions.filter((p) => !p.employeeId)) {
      let hire = pendingHires.find((h) => h.positionId === position.id)
      if (!hire && position.role === 'contributor') { hire = { positionId: position.id, requestedMonth: state.month, arrivalMonth: state.month + 1 }; pendingHires.push(hire) }
      events.push({ id: `${state.month}:vacancy:${position.id}`, month: state.month, kind: 'vacancy', positionId: position.id, role: position.role, teamId: position.teamId, arrivalMonth: hire?.arrivalMonth ?? null })
    }
    const employees = [...people.values()]
    const organization = { ...state.organization, employees, teams: state.organization.teams.map((t) => ({ ...t, managerId: positions.find((p) => p.id === `${t.id}-manager`)!.employeeId, memberIds: t.memberIds.map((_, i) => positions.find((p) => p.id === `${t.id}-member-${i + 1}`)!.employeeId) })) }
    const outgoing = decisions.filter((p) => p.accepted)
    const report = { ...state.reports.at(-1)!, employees, events, offers: decisions, headcountEnd: employees.length, incomingTransfers: events.filter((e) => e.kind === 'transfer').length, voluntaryDepartures: outgoing.length, highAbilityDepartures: outgoing.filter((p) => state.organization.employees.find((e) => e.id === p.employeeId)?.highAbility).length, vacancyCount: positions.filter((p) => !p.employeeId).length, averageFit: employees.length ? employees.reduce((s, p) => s + getCurrentFit(p), 0) / employees.length : 0, mismatchRate: employees.length ? employees.filter((p) => getFitBand(getCurrentFit(p)) === 'low').length / employees.length : 0 }
    return { ...state, organization, pendingHires, departures, reports: [...state.reports.slice(0, -1), report] }
  })
}
export function finishMarketMonth(companies: readonly SimulationState[], previous: readonly MarketCompany[]): SimulationState {
  if (!previous.length) return companies[0]!
  const [own, ...rivals] = matchTransfers(companies)
  return { ...own!, rivals: rivals.map((state) => ({ id: state.companyId, simulation: { ...state, reports: state.reports.slice(-12), departures: state.departures.slice(-100) }, history: [...previous.find((r) => r.id === state.companyId)!.history, trendPoint(state)] })) }
}
