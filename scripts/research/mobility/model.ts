import { strict as assert } from 'node:assert'
import { DEFAULT_CONFIG, getFitBand, type Role } from '../../../src/domain/organization'
import { HEADS, DIVISIONS, SECTIONS, roleAt, sectionAt, draw, promotionScore, type Worker, type Firm } from '../../../src/features/arena/enterprise'
import { DEFAULT_SETUP, LIMIT, searches, startMarket, type Search } from '../../../src/features/arena/game'
import { QUARTERLY_DEPARTURE_RATE } from '../../../src/simulation/constants'
import { createEmployee } from '../../../src/simulation/initialize'
import { keyedUniform } from '../../../src/simulation/random'

export interface Rule { width:number; external:number|null; internal:boolean }
export const rules:Rule[] = [0,50,100,200,500].flatMap(width =>
  [null,10].map(external => ({width,external,internal:false})))
rules.push(...[0,20,30].map(external => ({width:200,external,internal:false})),
  {width:200,external:null,internal:true}, {width:200,external:10,internal:true})

export type Person = Omit<Worker,'role'|'teamId'> & {section:number; role:Role; teamId:string|null}
export type Company = Omit<Firm,'seats'> & {seats:Person[]}
const cmp = (a:{id:string},b:{id:string}) => a.id.localeCompare(b.id)
export const empty = () => ({production:0,personQuarters:0,incoming:0,outgoing:0,retired:0,
  managerDrops:0,directorDrops:0,managerHires:0,directorHires:0,lowManagers:0,lowDirectors:0,
  staff:0,atLower:0,atUpper:0})
type Totals = ReturnType<typeof empty>

function assign(seats:Person[], person:Person, seat:number, turn:number, section=-1) {
  person.entered=turn
  person.role=roleAt(seat)
  person.seat=seat
  person.section=section
  person.teamId=String(section)
  seats[seat]=person
}

export function production(seats:Person[]) {
  const sums=new Float64Array(SECTIONS)
  for(let i=HEADS;i<seats.length;i++) {
    const e=seats[i]!
    sums[e.section]!+=e.abilities.contributor
  }
  let result=0
  for(let s=0;s<SECTIONS;s++) {
    result+=3*sums[s]!*(.8+.004*seats[DIVISIONS+s]!.abilities.manager)
      *(.9+.002*seats[Math.floor(s/10)]!.abilities.executive)
  }
  return result
}

// Replace a departing manager from the next tier, always leaving one staff seat to fill.
function promote(f:Company, seat:number, turn:number, noise=15) {
  const from=seat<DIVISIONS?DIVISIONS:HEADS
  const end=seat<DIVISIONS?HEADS:f.seats.length
  let best:Person|undefined, high=-Infinity
  for(let i=from;i<end;i++) {
    const e=f.seats[i]!
    if(e.entered===turn) continue
    const score=promotionScore(e,f.policy,turn,noise)
    if(score>high || (score===high && best && e.id<best.id)) {
      best=e
      high=score
    }
  }
  assert(best)
  const old={seat:best.seat,section:best.section}
  assign(f.seats,best,seat,turn)
  return old
}

export function turnover(f:Company, company:number, seed:string, turn:number, stats:Totals, noise=15) {
  const vacancies:number[]=[]
  for(const e of f.seats) {
    if(turn-e.birthTurn>=260 || draw(e.key,turn,0)<QUARTERLY_DEPARTURE_RATE) {
      vacancies.push(e.seat)
      e.entered=turn // ineligible while the departing occupant awaits replacement
    }
  }
  stats.retired+=vacancies.length
  const config={...DEFAULT_CONFIG,seed}
  for(let k=0;k<vacancies.length;k++) {
    let seat=vacancies[k]!
    let section=f.seats[seat]!.section
    while(seat<HEADS) ({seat,section}=promote(f,seat,turn,noise))
    const id='graduate-'+company+'-'+turn+'-'+k
    const grad=createEmployee(config,id,seat,'contributor',null,turn)
    const key=Math.floor(keyedUniform(seed,'person',id)*4294967296)
    assign(f.seats,{...grad,seat,key,entered:turn,section:-1},seat,turn,section)
  }
}

function weakest(f:Company,role:Role,turn:number) {
  const start=role==='executive'?0:DIVISIONS
  const end=role==='executive'?DIVISIONS:HEADS
  let low:Person|undefined
  for(let i=start;i<end;i++) {
    const e=f.seats[i]!
    if(e.entered===turn) continue
    if(!low || e.abilities[role]<low.abilities[role] ||
      (e.abilities[role]===low.abilities[role] && cmp(e,low)<0)) low=e
  }
  return low
}

export function qualifies(e:Worker,incumbent:Worker,delta:number|null) {
  const role=incumbent.role
  return delta!==null && e.abilities[role]-incumbent.abilities[role]>delta
}

function internal(f:Company,turn:number,stats:Totals) {
  for(const role of ['executive','manager'] as const) {
    const from=role==='executive'?'manager':'contributor'
    const candidates=f.seats.filter(e=>e.role===from && e.entered!==turn)
      .sort((a,b)=>b.abilities[role]-a.abilities[role] || cmp(a,b))
    for(const e of candidates) {
      const low=weakest(f,role,turn)
      if(!low || !qualifies(e,low,10)) break
      const {seat,section}=e
      assign(f.seats,e,low.seat,turn)
      assign(f.seats,low,seat,turn,section)
      if(role==='executive') stats.directorDrops++
      else stats.managerDrops++
    }
  }
}

function removeStaff(f:Company,seat:number) {
  const last=f.seats.pop()!
  if(seat<f.seats.length) {
    f.seats[seat]=last
    last.seat=seat
  }
}

export function match(companies:Company[],people:Search[],turn:number,rule:Rule,stats:Totals[]) {
  const sizes=companies.map(f=>{
    const counts=new Int32Array(SECTIONS)
    for(const e of f.seats) if(e.role==='contributor') counts[e.section]!++
    return counts
  })
  let pending=people.filter(a=>a.options[0]!.gain>1e-9 &&
    (a.person.role==='contributor' || rule.external!==null))
    .sort(({person:a},{person:b})=>b.abilities[b.role]-a.abilities[a.role] || cmp(a,b))
  while(pending.length) {
    const openings=companies.map(f=>1000+rule.width+HEADS-f.seats.length)
    const waiting:Search[]=[]
    let moved=0
    for(const a of pending) {
      const e=a.person as Person
      if(e.entered===turn) continue
      const src=companies[a.from]!
      if(src.seats.length<=HEADS+1000-rule.width) {
        waiting.push(a)
        continue
      }
      let hired=false
      for(const option of a.options) {
        if(option.gain<=1e-9) break
        const j=option.firm
        if(!openings[j]) continue
        const dst=companies[j]!
        const manager=weakest(dst,'manager',turn)
        const director=weakest(dst,'executive',turn)
        const senior=e.role==='manager'
        if(senior && (!director || !manager || !qualifies(e,director,rule.external))) continue
        assert.equal(src.seats[e.seat],e)
        const removed=senior?promote(src,e.seat,turn):e
        sizes[a.from]![removed.section]!--
        removeStaff(src,removed.seat)
        let staff=e
        if(manager && (senior || qualifies(e,manager,rule.external))) {
          if(senior && director) {
            assign(dst.seats,e,director.seat,turn)
            assign(dst.seats,director,manager.seat,turn)
            stats[j]!.directorDrops++
            stats[j]!.directorHires++
          } else {
            assign(dst.seats,e,manager.seat,turn)
            stats[j]!.managerHires++
          }
          staff=manager
          stats[j]!.managerDrops++
        }
        const counts=sizes[j]!
        let section=0
        for(let s=1;s<SECTIONS;s++) if(counts[s]!<counts[section]!) section=s
        counts[section]!++
        assign(dst.seats,staff,dst.seats.length,turn,section)
        openings[j]!--
        stats[j]!.incoming++
        stats[a.from]!.outgoing++
        moved++
        hired=true
        break
      }
      if(!hired) waiting.push(a)
    }
    if(!moved) break
    pending=waiting
  }
}

export function simulate(seed:number,rule:Rule,managersOnly=false) {
  const setup={...DEFAULT_SETUP,seed,mobility:.05,aptitudeNoise:15}
  const state=startMarket(setup)
  const companies=state.companies as Company[]
  for(const f of companies) {
    for(const e of f.seats) e.section=e.seat<HEADS?-1:sectionAt(e.seat)
    assert.equal(production(f.seats),state.base)
  }
  const stats=companies.map(empty)
  for(let turn=1;turn<=LIMIT;turn++) {
    state.turn=turn
    companies.forEach((f,j)=>{
      stats[j]!.production+=production(f.seats)
      stats[j]!.personQuarters+=f.seats.length
      turnover(f,j,state.seed,turn,stats[j]!)
    })
    if(rule.width) {
      const applicants=searches(state,setup,true)
      match(companies,managersOnly?applicants.filter(a=>a.person.role==='contributor'):applicants,turn,rule,stats)
    }
    const ids=new Set<string>()
    companies.forEach((f,j)=>{
      const t=stats[j]!
      if(rule.internal) internal(f,turn,t)
      t.staff=f.seats.length-HEADS
      assert.equal(t.staff,1000+t.incoming-t.outgoing)
      assert(Math.abs(t.staff-1000)<=rule.width)
      if(t.staff===1000-rule.width) t.atLower++
      if(t.staff===1000+rule.width) t.atUpper++
      for(let k=0;k<f.seats.length;k++) {
        const e=f.seats[k]!
        ids.add(e.id)
        assert(e.seat===k && e.role===roleAt(k))
        if(k>=HEADS) assert(e.section>=0 && e.section<SECTIONS)
        else if(getFitBand(e.abilities[e.role])==='low') {
          if(k<DIVISIONS) t.lowDirectors++
          else t.lowManagers++
        }
      }
    })
    assert.equal(ids.size,5550)
    assert.equal(stats.reduce((n,s)=>n+s.staff,0),5000)
  }
  return {seed,...rule,base:state.base,stats}
}
