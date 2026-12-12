import { ageAt, DEFAULT_CONFIG, type Employee, type Role } from '../../domain/organization'
import type { SimulationState, TransferDecision } from '../../domain/simulation'
import { createOrganization } from '../../simulation/initialize'
import { careerScore, finishMarketTurn, prospectEvaluator } from '../../simulation/market'
import { keyedUniform } from '../../simulation/random'
import { RIVAL_STRATEGIES } from '../../simulation/strategies'
import { createSimulation, generateExternalDepartures, resolveTurn } from '../../simulation/turn'

export const FIRMS = [{ id:'own', name:'PETER', rule:'現職75%' },
  ...RIVAL_STRATEGIES.map((s,i) => ({ id:s.id, name:s.name, rule:['現職100%','適性100%','折半','抽選'][i]! }))]
export const LIMIT = 40
export const sum = (values:number[]) => values.reduce((a,b) => a+b,0)
export interface Setup {
  seed:number
  mobility:number
  rho:number
  cost:number
  preference:'individual'|'promotion'|'evaluation'
  search:'ranked'|'first'
}
export const DEFAULT_SETUP:Setup = { seed:3, mobility:.25, rho:.5, cost:4, preference:'individual', search:'ranked' }

export function startMarket(setup:Setup) {
  const config = { ...DEFAULT_CONFIG, seed:`channels-${setup.seed}`, correlation:setup.rho, mobilityRate:setup.mobility,
    mobilityThreshold:setup.cost, transferHiring:'current' as const }
  return createSimulation(createOrganization(config),{promotion:'mixed',performanceWeight:75,aptitudeWeight:25})
}

export interface Option {
  firm:number
  rank:number
  seats:number
  evaluation:number
  chance:number
  utility:number
  gain:number
}
export interface Search {
  person:Employee
  from:number
  priority:number
  cost:number
  horizon:number
  status:'search'|'inactive'|'new'|'top'
  options:Option[]
}
export interface Move {
  id:string
  from:number
  to:number
  wave:number
  preference:number
  gain:number
}
export interface Attempt { firm:number; wave:number; outcome:'empty'|'lost'|'hired' }
export interface Match {
  moves:Move[]
  attempts:Record<string,Attempt[]>
}

const superior:Partial<Record<Role,Role>> = { contributor:'manager',manager:'executive' }
const EPS = 1e-9

// Distribution of openings among today's supervisors. Each can leave at most once.
// The applicant holds the present competitor order fixed and cannot see future shocks.
export function openings(exitProbabilities:number[]) {
  const dist = [1]
  for (const p of exitProbabilities) {
    for (let i=dist.length;i>=0;i--) dist[i] = (dist[i] ?? 0)*(1-p) + (dist[i-1] ?? 0)*p
  }
  return dist
}

export function searches(companies:SimulationState[],setup:Setup, only?:Set<string>): Search[] {
  const estimate = prospectEvaluator(companies)
  const {turn,organization:{config}} = companies[0]!
  const retirement = config.retirementAge ?? 65
  const ties = companies.map(c => {
    const ids = new Map<string,string[]>()
    for (const e of c.organization.employees) {
      const key = e.role+'/'+careerScore(e,c)
      const tied = ids.get(key) ?? []
      tied.push(e.id)
      ids.set(key,tied)
    }
    return ids
  })
  const distributions = new Map<string,number[]>()
  function opportunities(firm:number,role:Role,horizon:number) {
    const key = [firm,role,horizon].join('/')
    if (!distributions.has(key)) {
      const bosses = companies[firm]!.organization.employees.filter(e => e.role === superior[role])
      const exit = 1-(1-(config.annualExitRate ?? .06))**(horizon/4)
      distributions.set(key,openings(bosses.map(b => ageAt(b,turn+horizon) >= retirement ? 1 : exit)))
    }
    return distributions.get(key)!
  }
  return companies.flatMap((c,from) => {
    const changed = new Set(c.reports.at(-1)!.events.flatMap(e => e.kind === 'promotion' || e.kind === 'hire' ? [e.employee.id] : []))
    return c.organization.employees.filter(p => !only || only.has(p.id)).map((person):Search => {
      const priority = setup.preference === 'individual' ? .3+.6*keyedUniform(config.seed,'career-priority',person.id)
        : setup.preference === 'promotion' ? 1 : 0
      const horizon = Math.min(12,Math.max(0,retirement*4+person.birthTurn-turn-1))
      const status = !superior[person.role] ? 'top' : changed.has(person.id) ? 'new'
        : keyedUniform(config.seed,'consider-transfer',turn,person.id) < setup.mobility ? 'search' : 'inactive'
      const options = status === 'top' ? [] : estimate(person).map((p,firm) => {
        const dest = companies[firm]!
        const lottery = dest.policy.promotion === 'random'
        // The promotion engine breaks ties by ID, including cloned initial cohorts.
        const tiedAhead = lottery ? 0 : (ties[firm]!.get(person.role+'/'+p.score) ?? []).filter(id => id < person.id).length
        const rank = p.rank+tiedAhead
        const dist = opportunities(firm,person.role,horizon)
        const chance = 100*sum(dist.map((prob,k) => prob*(lottery ? Math.min(1,k/p.candidateCount) : Number(k >= rank))))
        const utility = priority*chance + (1-priority)*p.score - (firm === from ? 0 : setup.cost)
        return {firm,rank:lottery ? 0 : rank,seats:p.vacancies,evaluation:p.score,chance,utility,gain:0}
      })
      for (const o of options) o.gain = o.utility-options[from]!.utility
      options.sort((a,b) => b.utility-a.utility || Number(b.firm===from)-Number(a.firm===from) || a.firm-b.firm)
      return { person, from, priority, cost:setup.cost, horizon, status, options }
    })
  })
}

// All firms have the same hiring priority within a role. In each wave serial
// allocation in that order implements employee proposals with deferred acceptance.
// New vacancies are released only after the wave. Each person can move once.
export function clearMarket(people:Search[], mode:Setup['search'], deviation?:{id:string; limit:number}):Match {
  const defaultLimit = mode === 'first' ? 1 : FIRMS.length - 1
  const pool = people.filter(s => s.status === 'search' && s.options[0]!.gain > EPS)
    .sort((a,b) => b.person.abilities[b.person.role] - a.person.abilities[a.person.role] ||
      a.person.id.localeCompare(b.person.id))
  const moves:Move[] = [], attempts:Record<string,Attempt[]> = {}
  const assigned = new Set<string>()
  for (const role of ['contributor','manager'] as const) {
    const group = pool.filter(s => s.person.role === role)
    if (!group.length) continue
    let seats = FIRMS.map((_,i) => group[0]!.options.find(o => o.firm === i)!.seats)
    for (let wave=1; ;wave++) {
      const remaining = [...seats]
      const released = FIRMS.map(() => 0)
      for (const s of group) {
        const id = s.person.id
        if (assigned.has(id)) continue
        const limit = deviation?.id === id ? deviation.limit : defaultLimit
        if (!limit) continue
        const log = attempts[id] ??= []
        for (const [index,o] of s.options.entries()) {
          if (o.gain <= EPS || index >= limit) break
          const to = o.firm
          if (!seats[to]) {
            if (wave===1) log.push({firm:to,wave,outcome:'empty'})
            continue
          }
          if (!remaining[to]) { log.push({firm:to,wave,outcome:'lost'}); continue }
          remaining[to]!--
          released[s.from]!++
          assigned.add(id)
          moves.push({ id,from:s.from,to,wave,preference:index+1,gain:o.gain })
          log.push({firm:to,wave,outcome:'hired'})
          break
        }
      }
      if (sum(released)===0) break
      seats = remaining.map((count,i) => count+released[i]!)
    }
  }
  return {moves,attempts}
}

// Hold everyone else's application rule fixed, not their realized assignments.
// Payoffs use the same pre-match estimates in all branches.
export function compareLimits(people:Search[], mode:Setup['search'], match:Match, id:string) {
  const s = people.find(p => p.person.id === id)
  if (s?.status !== 'search') return []
  const n = s.options.filter(o => o.gain > EPS).length
  if (!n) return []
  const baseline = new Map(match.moves.map(m => [m.id,m.to]))
  return Array.from({length:n+1},(_,limit) => {
    const current = limit === (mode === 'first' ? 1 : n)
    const result = current ? match : clearMarket(people,mode,{id,limit})
    const move = result.moves.find(m => m.id === id)
    const after = new Map(result.moves.map(m => [m.id,m.to]))
    const others = people.filter(p => p.person.id !== id && after.get(p.person.id) !== baseline.get(p.person.id))
    return {limit,current,move,gain:move?.gain ?? 0,others:others.length}
  })
}

export function stepMarket(start:SimulationState,setup:Setup) {
  const {rivals,...own} = start
  const companies = [own,...rivals!.map(r => r.simulation)].map(c => resolveTurn(c,generateExternalDepartures(c)))
  const people = searches(companies,setup)
  const byId = new Map(people.map(s => [s.person.id,s]))
  const ranked = clearMarket(people,'ranked'), first = clearMarket(people,'first')
  const match = setup.search === 'ranked' ? ranked : first
  const flows = FIRMS.map(() => FIRMS.map(() => 0))
  const assignments = match.moves.map(({id,from,to,gain}):TransferDecision => {
    flows[from]![to]!++
    const current = byId.get(id)!.options.find(o => o.firm===from)!.utility
    return { employeeId:id,turn:start.turn+1,fromCompany:FIRMS[from]!.id,toCompany:FIRMS[to]!.id,
      fromName:FIRMS[from]!.name,toName:FIRMS[to]!.name,currentOutlook:current,targetOutlook:current+gain,advantage:gain,accepted:true }
  })
  const state = finishMarketTurn(companies,rivals!,assignments)
  // Revalue the accepted job with the actual new coworkers, keeping the original
  // staying utility as benchmark. This is a forecast check, not another move.
  const updatedGain:Record<string,number> = {}
  const updated = searches([state,...state.rivals!.map(r => r.simulation)],setup,new Set(match.moves.map(m => m.id)))
  for (const s of updated) {
    const before = byId.get(s.person.id)!
    const stay = before.options.find(o => o.firm === before.from)!.utility
    updatedGain[s.person.id] = s.options.find(o => o.firm === s.from)!.utility - setup.cost - stay
  }
  const promotions = companies.map(c => c.reports.at(-1)!.events.filter(e=>e.kind==='promotion').length)
  return {state,frame:{ turn:state.turn,people,match,updatedGain,first:first.moves,ranked:ranked.moves,flows,promotions }}
}
export type Frame = ReturnType<typeof stepMarket>['frame']
