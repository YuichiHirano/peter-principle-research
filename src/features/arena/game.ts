import { type Employee } from '../../domain/organization'
import { RIVAL_STRATEGIES } from '../../simulation/strategies'
import { DIVISIONS, HEADS, score, resolveCompany, transfer, draw, type Market, type Worker } from './enterprise'
export { startMarket } from './enterprise'

export const FIRMS = [{ id:'own', name:'PETER', rule:'現職75%' },
  ...RIVAL_STRATEGIES.map((s,i) => ({ id:s.id, name:s.name, rule:['現職100%','適性100%','折半','抽選'][i]! }))]
export const LIMIT = 40
export const sum = (values:number[]) => values.reduce((a,b) => a+b,0)
export interface Setup {
  seed:number
  mobility:number
  rho:number
  aptitudeNoise:number
  cost:number
  preference:'individual'|'promotion'|'evaluation'
  search:'ranked'|'first'
}
export const DEFAULT_SETUP:Setup = { seed:3, mobility:.25, rho:.5, aptitudeNoise:0, cost:4, preference:'individual', search:'ranked' }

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

// The distribution depends on the number of certain retirements, not identities.
const tails=new Map<number,{survival:number[];mean:number}>()
function openingsFor(count:number,certain:number,h:number) {
  const key=(count*101+certain)*13+h
  let dist=tails.get(key)
  if(!dist) {
    const p=1-.94**(h/4)
    const survival=openings(Array(count-certain).fill(p))
    for(let i=survival.length-2;i>=0;i--) survival[i]!+=survival[i+1]!
    dist={survival,mean:certain+p*(count-certain)}
    tails.set(key,dist)
  }
  return dist
}

function target(market:Market,firm:number,manager:boolean) {
  const {seats,policy}=market.companies[firm]!
  const start=manager?DIVISIONS:HEADS,end=manager?HEADS:seats.length
  const order:{value:number,id:string}[]=[]
  for(let i=start;i<end;i++) {
    const person=seats[i]
    if(person) order.push({value:score(person,policy),id:person.id})
  }
  if(policy!=='lottery') order.sort((a,b)=>b.value-a.value || (a.id<b.id?-1:1))
  const certain=Array<number>(13).fill(0)
  let count=0
  for(let i=manager?0:DIVISIONS;i<start;i++) {
    const e=seats[i]
    if(!e) continue
    count++
    for(let h=Math.max(0,260+e.birthTurn-market.turn);h<=12;h++) certain[h]!++
  }
  return (person:Worker,h:number,from:number,priority:number,cost:number):Option=>{
    const evaluation=score(person,policy)
    const n=order.length+Number(from!==firm)
    const retired=certain[h]!
    const dist=openingsFor(count,retired,h)
    let rank=0,chance=0
    if(policy==='lottery') {
      // In this hierarchy openings <= 100 and cohorts usually exceed that.
      chance=100*dist.mean/n
      if(n<count) {
        chance=0
        for(let k=1;k<=n;k++) chance+=100*(k<=retired?1:dist.survival[k-retired]??0)/n
      }
    } else {
      let lo=0,hi=order.length
      while(lo<hi) {
        const mid=(lo+hi)>>>1,other=order[mid]!
        if(other.value>evaluation || (other.value===evaluation && other.id<person.id)) lo=mid+1
        else hi=mid
      }
      rank=lo+1
      chance=rank<=retired?100:100*(dist.survival[rank-retired]??0)
    }
    const utility=priority*chance+(1-priority)*evaluation-(firm===from?0:cost)
    return {firm,rank,seats:end-start-order.length,evaluation,chance,utility,gain:0}
  }
}

export function searches(market:Market,setup:Setup,batch=false,only?:Set<string>):Search[] {
  const people:Search[]=[]
  const optionsByRole=[false,true].map(manager=>market.companies.map((_,i)=>target(market,i,manager)))
  for(const [from,company] of market.companies.entries()) for(const person of company.seats) {
    if(!person || (only && !only.has(person.id))) continue
    const status=person.role==='executive'?'top':person.entered===market.turn?'new':
      draw(person.key,market.turn,1)<setup.mobility?'search':'inactive'
    if(batch && status!=='search') continue
    const priority=setup.preference==='individual'?.3+.6*draw(person.key,0,5):setup.preference==='promotion'?1:0
    const horizon=Math.max(0,Math.min(12,259+person.birthTurn-market.turn))
    const options=status==='top'?[]:optionsByRole[Number(person.role==='manager')]!.map(fn=>fn(person,horizon,from,priority,setup.cost))
    for(const o of options) o.gain=o.utility-options[from]!.utility
    options.sort((a,b)=>b.utility-a.utility || Number(b.firm===from)-Number(a.firm===from) || a.firm-b.firm)
    people.push({person,from,priority,cost:setup.cost,horizon,status,options})
  }
  return people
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

function settle(start:Market,setup:Setup,record:boolean) {
  const turn=start.turn+1
  const companies=start.companies.map((c,i)=>resolveCompany(c,i,start.seed,turn,setup))
  const state={...start,companies,turn}
  const people=(!record && !setup.mobility)?[]:searches(state,setup,!record)
  const byId=new Map(people.map(s=>[s.person.id,s]))
  const match=clearMarket(people,setup.search)
  const flows=FIRMS.map(()=>FIRMS.map(()=>0))
  const empty=companies.map(c=>c.seats.flatMap((e,i)=>e?[]:[i]))
  for(const {id,from,to} of match.moves) {
    const person=byId.get(id)!.person as Worker
    const dest=empty[to]!
    const index=dest.findIndex(i=>person.role==='manager'?i>=DIVISIONS && i<HEADS:i>=HEADS)
    if(index<0) throw Error('空席なし')
    const seat=dest.splice(index,1)[0]!
    transfer(companies[from]!,companies[to]!,person,seat,turn)
    empty[from]!.push(person.seat)
    flows[from]![to]!++
  }
  return {state,companies,people,byId,match,flows}
}

export function stepFirms(start:Market,setup:Setup) {
  return settle(start,setup,false).state
}

export function stepMarket(start:Market,setup:Setup,includeInactive=true) {
  const {state,companies,people,byId,match,flows} = settle(start,setup,includeInactive)
  const ranked = setup.search === 'ranked' ? match : clearMarket(people,'ranked')
  const first = setup.search === 'first' ? match : clearMarket(people,'first')
  // Revalue the accepted job with the actual new coworkers, keeping the original
  // staying utility as benchmark. This is a forecast check, not another move.
  const updatedGain:Record<string,number> = {}
  const updated = searches(state,setup,false,new Set(match.moves.map(m => m.id)))
  for (const s of updated) {
    const before = byId.get(s.person.id)!
    const stay = before.options.find(o => o.firm === before.from)!.utility
    updatedGain[s.person.id] = s.options.find(o => o.firm === s.from)!.utility - setup.cost - stay
  }
  const promotions = companies.map(c => c.promoted.length)
  return {state,frame:{ turn:state.turn,people,match,updatedGain,first:first.moves,ranked:ranked.moves,flows,promotions }}
}
export type Frame = ReturnType<typeof stepMarket>['frame']
