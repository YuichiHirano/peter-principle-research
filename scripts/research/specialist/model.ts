import { strict as assert } from 'node:assert'
import { getFitBand, type Employee, type Role } from '../../../src/domain/organization'
import { HEADS, sectionAt, roleAt } from '../../../src/features/arena/enterprise'
import { DEFAULT_SETUP, LIMIT, startMarket, searches, type Search } from '../../../src/features/arena/game'
import { keyedNormal, keyedUniform } from '../../../src/simulation/random'
import { toAbilityScore } from '../../../src/simulation/initialize'
import { empty, match, production, turnover, type Company, type Person } from '../mobility/model'

export const policies = [
  {id:'A', current:1, specialist:false},
  {id:'B', current:0, specialist:false},
  {id:'C', current:.5, specialist:false},
  {id:'D', current:1, specialist:true},
  {id:'E', current:0, specialist:true},
]
const standard = {r:.7, benefit:10, mobility:.05}
export const settings = [standard, ...[.3,.9].map(r=>({...standard,r})),
  ...[0,5,20].map(benefit=>({...standard,benefit})), {...standard,mobility:0}]
const bounds = {width:200, external:null, internal:false}
export const skilled = (e:Employee) => e.role==='contributor' && e.abilities.contributor>=80

// No adviser sees the latent ability. The test is portable across companies
// and shared by the person and the firm, with one shock per person and tier.
export function testScore(truth:number, r:number, shock:number) {
  assert(r>=0 && r<1 && truth>0 && truth<100)
  return toAbilityScore(r*Math.log(truth/(100-truth))+Math.sqrt(1-r*r)*shock)
}

export function assessments(seed:string, r:number) {
  const records=new WeakMap<Person,{truth:Employee['abilities'];role:Role}>()
  return (e:Person) => {
    const old=records.get(e)
    if(old?.role===e.role) return
    if(old) assert((old.role==='contributor' && e.role==='manager') ||
                   (old.role==='manager' && e.role==='executive'))
    const truth=old?.truth ?? e.abilities
    const next=(role:Role)=>testScore(truth[role],r,keyedNormal(seed,'assessment',e.id,role))
    const abilities={
      contributor:truth.contributor,
      manager:e.role==='contributor'?next('manager'):truth.manager,
      executive:e.role==='contributor'?NaN:e.role==='manager'?next('executive'):truth.executive,
    }
    records.set(e,{truth,role:e.role})
    Object.assign(e,{abilities})
  }
}

// Equal offers are common for two firms with the same promotion rule.
// A fixed firm-index tiebreak would systematically favor one of them.
export function valueSpecialty(search:Search, offers:boolean[], benefit:number, seed:string) {
  const premium=skilled(search.person)?benefit:0
  const stay=search.options.find(o=>o.firm===search.from)!
  for(const o of search.options) if(offers[o.firm]) o.utility+=premium
  for(const o of search.options) o.gain=o.utility-stay.utility
  const tie=(firm:number)=>keyedUniform(seed,'destination',search.person.id,firm)
  search.options.sort((a,b)=>b.utility-a.utility ||
    Number(b.firm===search.from)-Number(a.firm===search.from) || tie(a.firm)-tie(b.firm))
}

const totals=()=>({...empty(),payroll:0, specialistQuarters:0, skilledIn:0, skilledOut:0,
  eligibleQuarters:0, promotedManagers:0, promotedDirectors:0, managerSum:0, directorSum:0})

export function simulate(seed:number, rotation:number, config:typeof standard) {
  const setup={...DEFAULT_SETUP,seed,mobility:config.mobility}
  const market=startMarket(setup)
  const firms=market.companies as Company[]
  const assess=assessments(market.seed,config.r)
  // Mirror the five rotations by exchanging the specialist labels within
  // each promotion rule. Zero pay utility must then give zero production gap.
  const order=rotation<5?[0,1,2,3,4]:[3,4,2,0,1]
  const assignment=firms.map((_,j)=>policies[order[(j+rotation)%5]!]!)
  const offers=assignment.map(a=>a.specialist)
  const stats=firms.map(totals)
  firms.forEach((f,j)=>{
    f.policy=assignment[j]!.current
    for(const e of f.seats) {
      e.section=e.seat<HEADS?-1:sectionAt(e.seat)
      assess(e)
    }
    assert.equal(production(f.seats),market.base)
  })
  for(let turn=1;turn<=LIMIT;turn++) {
    market.turn=turn
    const origin=new Map<Person,number>()
    firms.forEach((f,j)=>{
      const s=stats[j]!
      s.production+=production(f.seats)
      s.personQuarters+=f.seats.length
      let qualified=0
      if(offers[j]) for(const e of f.seats) if(skilled(e)) qualified++
      s.specialistQuarters+=qualified
      s.payroll+=f.seats.length-HEADS+.5*qualified+100*1.5+10*2
      // Aptitude is already a noisy score; no second draw during selection.
      turnover(f,j,market.seed,turn,s,0)
      for(const e of f.seats) {
        if(e.entered===turn) {
          assess(e)
          if(e.role==='manager') {
            s.promotedManagers++
            s.managerSum+=e.abilities.manager
          } else if(e.role==='executive') {
            s.promotedDirectors++
            s.directorSum+=e.abilities.executive
          }
        } else if(skilled(e)) {
          origin.set(e,j)
          s.eligibleQuarters++
        }
      }
    })
    if(config.mobility) {
      const pool=searches(market,setup,true).filter(a=>a.person.role==='contributor')
      for(const a of pool) valueSpecialty(a,offers,config.benefit,market.seed)
      match(firms,pool,turn,bounds,stats)
    }
    const ids=new Set<string>()
    firms.forEach((f,j)=>{
      const s=stats[j]!
      s.staff=f.seats.length-HEADS
      assert.equal(s.staff,1000+s.incoming-s.outgoing)
      assert(s.staff>=800 && s.staff<=1200)
      if(s.staff===800) s.atLower++
      if(s.staff===1200) s.atUpper++
      for(const e of f.seats) {
        ids.add(e.id)
        assert(e.role===roleAt(e.seat) && f.seats[e.seat]===e)
        if(e.role==='contributor') {
          if(e.entered!==turn) continue
          const from=origin.get(e)
          if(from!==undefined && from!==j) {
            stats[from]!.skilledOut++
            s.skilledIn++
          }
        } else if(getFitBand(e.abilities[e.role])==='low') {
          if(e.role==='manager') s.lowManagers++
          else s.lowDirectors++
        }
      }
      assert(s.managerDrops===0 && s.directorDrops===0)
    })
    assert.equal(ids.size,5550)
    assert.equal(stats.reduce((n,s)=>n+s.staff,0),5000)
    assert.equal(stats.reduce((n,s)=>n+s.skilledIn-s.skilledOut,0),0)
  }
  return {seed,rotation,...config,base:market.base,firms:stats.map((s,j)=>({policy:assignment[j]!.id,...s}))}
}
