import { DEFAULT_CONFIG, type Employee, type Role } from '../../domain/organization'
import { createEmployee } from '../../simulation/initialize'
import { quarterlyProbability } from '../../simulation/constants'
import { keyedUniform } from '../../simulation/random'
import type { Setup } from './game'

// Fixed seat order: 10 division heads, 100 section heads, 1,000 staff.
// The shared domain's third skill ("executive") is division management here.
// Corporate management sits outside the market and has a constant factor of 1.
export const DIVISIONS=10, SPAN=10, SECTIONS=DIVISIONS*SPAN
export const HEADS=DIVISIONS+SECTIONS, SIZE=HEADS+SECTIONS*SPAN
export const LABELS:Record<Role,string>={contributor:'担当者',manager:'課長',executive:'部長'}
export const roleAt=(seat:number):Role => seat<DIVISIONS?'executive':seat<HEADS?'manager':'contributor'
export const sectionAt=(seat:number)=>seat<HEADS?seat-DIVISIONS:Math.floor((seat-HEADS)/SPAN)
export const divisionAt=(seat:number)=>seat<DIVISIONS?seat:Math.floor(sectionAt(seat)/SPAN)
export const assignment=(seat:number)=>seat<DIVISIONS?'第'+(seat+1)+'部':'第'+(divisionAt(seat)+1)+'部 第'+(sectionAt(seat)%SPAN+1)+'課'

export interface Worker extends Employee {
  seat:number
  key:number
  entered:number
}
export type Seats=(Worker|null)[]
export type Policy = number | 'lottery'
export interface Firm {
  policy:Policy
  seats:Seats
  promoted:Worker[]
  incoming:Worker[]
  outgoing:Worker[]
  output:number
  front:number
}
export interface Market {
  companies:Firm[]
  turn:number
  base:number
  initialLow:number
  seed:string
}
const prefixes=['','merit:','nova:','blend:','chance:']
const policies:Policy[]=[.75,1,0,.5,'lottery']
const exit=quarterlyProbability(.06)

// Partition each worker's deterministic random stream by quarter and event.
// Keys remain with the individual on transfer, independently of array order.
export function draw(key:number,turn:number,channel:number) {
  let h=key ^ Math.imul(0x9e3779b9,turn*8+channel)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>0)/4294967296+0.5/4294967296
}
function place(e:Worker,seat:number,entered:number):Worker {
  return {...e,seat,role:roleAt(seat),teamId:assignment(seat),entered}
}
function worker(e:Employee,id:string,seed:string,seat:number,entered:number,company:number):Worker {
  const block = entered * prefixes.length + company
  const name = `human-${block * SIZE + seat + 1}`
  return {...e,id,name,key:Math.floor(keyedUniform(seed,'person',id)*4294967296),seat,entered,teamId:assignment(seat)}
}
export function production(seats:Seats) {
  let output=0,front=0
  for(let s=0;s<SECTIONS;s++) {
    const section=seats[DIVISIONS+s],division=seats[Math.floor(s/SPAN)]
    const a=section?.abilities.manager,b=division?.abilities.executive
    let raw=0
    for(let i=HEADS+s*SPAN;i<HEADS+(s+1)*SPAN;i++) raw+=seats[i]?.abilities.contributor ?? 0
    front+=3*raw
    output+=3*raw*(a===undefined?.75:.8+.004*a)*(b===undefined?.85:.9+.002*b)
  }
  return {front,output}
}
export function startMarket(setup:Setup,swap=false):Market {
  const seed='enterprise-'+setup.seed
  const config={...DEFAULT_CONFIG,seed,correlation:setup.rho}
  const staff=Array.from({length:SIZE},(_,i)=>createEmployee(config,'E'+String(i+1).padStart(4,'0'),i,roleAt(i),null))
  const companies=prefixes.map((prefix,i):Firm=>({
    policy:policies[swap && (i===1 || i===2)?3-i:i]!,
    seats:staff.map((e,seat)=>worker(e,prefix+e.id,seed,seat,0,i)),
    promoted:[],incoming:[],outgoing:[],front:0,output:0
  }))
  return {seed,turn:0,companies,initialLow:staff.slice(0,HEADS).filter(e=>Math.round(e.abilities[e.role])<40).length,base:production(companies[0]!.seats).output}
}

export function score(e:Employee,policy:Policy) {
  if(policy==='lottery') return 50
  const a=e.abilities
  return e.role==='manager'?policy*a.manager+(1-policy)*a.executive:policy*a.contributor+(1-policy)*a.manager
}
export function promotionScore(e:Worker,policy:Policy,turn:number,noise:number) {
  if(policy==='lottery') return draw(e.key,turn,2)
  if(!noise || policy===1) return score(e,policy)
  const z=Math.sqrt(-2*Math.log(draw(e.key,turn,3)))*Math.cos(2*Math.PI*draw(e.key,turn,4))
  const upper=e.role==='manager'?e.abilities.executive:e.abilities.manager
  return policy*e.abilities[e.role]+(1-policy)*Math.min(100,Math.max(0,upper+z*noise))
}

export function resolveCompany(previous:Firm,index:number,seed:string,turn:number,setup:Setup):Firm {
  const {policy}=previous
  const seats=previous.seats.slice()
  const promoted:Worker[]=[],pending:number[]=[]
  for(let i=0;i<SIZE;i++){
    const e=seats[i]
    if(!e) {
      if(i>=HEADS) pending.push(i)
    } else if(turn-e.birthTurn>=260 || draw(e.key,turn,0)<exit) seats[i]=null
  }
  // Fill director vacancies first. All candidates are ranked once per tier.
  for(const [start,end,limit] of [[0,DIVISIONS,HEADS],[DIVISIONS,HEADS,SIZE]] as const) {
    const vacancies:number[]=[]
    for(let i=start;i<end;i++) if(!seats[i]) vacancies.push(i)
    if(!vacancies.length) continue
    const candidates=[]
    for(let i=end;i<limit;i++) {
      const e=seats[i]
      if(e) candidates.push({e,value:promotionScore(e,policy,turn,setup.aptitudeNoise)})
    }
    candidates.sort((a,b)=>b.value-a.value || (a.e.id<b.e.id?-1:1))
    for(let k=0;k<vacancies.length && k<candidates.length;k++) {
      const old=candidates[k]!.e, seat=vacancies[k]!
      seats[old.seat]=null
      const person=place(old,seat,turn)
      seats[seat]=person
      promoted.push(person)
    }
  }
  const config={...DEFAULT_CONFIG,seed,correlation:setup.rho}
  for(const seat of pending) {
    const id=prefixes[index]+'H'+turn+'-'+seat
    const e=createEmployee(config,id,seat+turn*SIZE,'contributor',null,turn)
    seats[seat]=worker(e,id,seed,seat,turn,index)
  }
  return {policy,seats,promoted,incoming:[],outgoing:[],...production(previous.seats)}
}

export function transfer(source:Firm,dest:Firm,e:Worker,seat:number,turn:number) {
  if(dest.seats[seat] || source.seats[e.seat]!==e || roleAt(seat)!==e.role) throw Error('転職と空席の不整合')
  source.seats[e.seat]=null
  source.outgoing.push(e)
  const moved=place(e,seat,turn)
  dest.seats[seat]=moved
  dest.incoming.push(moved)
}
