import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { DEFAULT_SETUP, startMarket, searches, type Search } from '../../../src/features/arena/game'
import { HEADS, promotionScore, sectionAt } from '../../../src/features/arena/enterprise'
import { keyedNormal } from '../../../src/simulation/random'
import { toAbilityScore } from '../../../src/simulation/initialize'
import { empty, turnover, type Company } from '../mobility/model'
import { testScore, assessments, valueSpecialty, simulate } from './model'

test('An assessment is an imperfect signal of the requested precision',()=>{
  assert.throws(()=>testScore(60,1,0))
  for(const r of [.3,.7,.9]) {
    let x=0,y=0,xx=0,yy=0,xy=0
    const n=20000
    for(let i=0;i<n;i++) {
      const z=keyedNormal('test','latent',i)
      const score=testScore(toAbilityScore(z),r,keyedNormal('test','noise',i))
      const t=Math.log(score/(100-score))
      x+=z;y+=t;xx+=z*z;yy+=t*t;xy+=z*t
    }
    const corr=(xy-x*y/n)/Math.sqrt((xx-x*x/n)*(yy-y*y/n))
    assert(Math.abs(corr-r)<.02)
  }
})

test('Only the current ability is revealed, and both selectors use the same test',()=>{
  const state=startMarket(DEFAULT_SETUP)
  const assess=assessments(state.seed,.7)
  const f=state.companies[0] as Company
  const e=f.seats[HEADS]!
  const truth=e.abilities
  for(const firm of state.companies as Company[]) {
    firm.policy=0
    for(const p of firm.seats) assess(p)
  }
  assert(Number.isNaN(e.abilities.executive))
  const test=promotionScore(e,0,1,0)
  assert.notEqual(test,truth.manager)
  assert.equal(promotionScore(e,1,1,0),truth.contributor)
  assert.equal(promotionScore(e,.5,1,0),(truth.contributor+test)/2)
  const search=searches(state,DEFAULT_SETUP,false,new Set([e.id]))[0]!
  assert(search.options.every(o=>o.evaluation===test))
  assess(e)
  assert.equal(e.abilities.manager,test)
  e.role='manager'
  assess(e)
  assert.equal(e.abilities.manager,truth.manager)
  assert.notEqual(e.abilities.executive,truth.executive)
  e.role='executive'
  assess(e)
  assert.equal(e.abilities.executive,truth.executive)
  e.role='manager'
  assert.throws(()=>assess(e))
})

test('No vacancy means no promotion, then only the top observed score fills one vacancy',()=>{
  const state=startMarket(DEFAULT_SETUP)
  const f=state.companies[0] as Company
  f.policy=0
  const assess=assessments(state.seed,.3)
  for(const p of f.seats) {
    p.key=0
    p.section=p.seat<HEADS?-1:sectionAt(p.seat)
    Object.assign(p,{birthTurn:-100})
    assess(p)
  }
  const heads=f.seats.slice(0,HEADS)
  turnover(f,0,state.seed,1,empty(),0)
  assert.deepEqual(f.seats.slice(0,HEADS),heads)
  const best=f.seats.slice(HEADS).sort((a,b)=>b.abilities.manager-a.abilities.manager)[0]!
  Object.assign(f.seats[12]!,{birthTurn:-258})
  turnover(f,0,state.seed,2,empty(),0)
  assert.equal(f.seats[12],best)
})

test('Specialist pay applies to staying as well as moving and starts at 80',()=>{
  const example=(ability:number,from:number)=>{
    const person=startMarket(DEFAULT_SETUP).companies[0]!.seats[HEADS]!
    Object.assign(person.abilities,{contributor:ability})
    const options=[{firm:from,utility:50,gain:0},{firm:1-from,utility:46,gain:-4}] as Search['options']
    const s={person,options,from,priority:.5,cost:4,status:'search',horizon:12} as Search
    valueSpecialty(s,[false,true],10,'test')
    return s.options.find(o=>o.firm!==from)!.gain
  }
  assert.equal(example(79.99,0),-4)
  assert.equal(example(80,0),6)
  assert.equal(example(80,1),-14)
})

test('The current-performance rule is invariant to test quality without transfers',()=>{
  const run=(r:number)=>simulate(1,0,{r,benefit:10,mobility:0}).firms
  const a=run(.3), b=run(.9)
  for(const i of [0,3]) assert.deepEqual(a[i],b[i])
  assert.notEqual(a[1]!.production,b[1]!.production)
  for(const f of a) assert(f.incoming===0 && f.outgoing===0 && f.staff===1000)
})

test('Swapping specialist labels leaves flows and output unchanged at zero utility',()=>{
  const run=(rotation:number)=>simulate(2,rotation,{r:.7,benefit:0,mobility:.05}).firms
  const original=run(0), swapped=run(5)
  assert.notEqual(original[0]!.payroll,swapped[0]!.payroll)
  for(const [i,f] of original.entries()) {
    for(const key of ['production','incoming','outgoing','skilledIn','skilledOut'] as const)
      assert.equal(f[key],swapped[i]![key])
  }
})
