import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { DEFAULT_SETUP, startMarket, type Search } from '../../../src/features/arena/game'
import { HEADS, sectionAt } from '../../../src/features/arena/enterprise'
import { empty, match, simulate } from './model'

function fixture(seat:number,gap:number,width=200) {
  const companies=startMarket(DEFAULT_SETUP).companies as Parameters<typeof match>[0]
  for(const f of companies) for(const e of f.seats) {
    e.section=e.seat<HEADS?-1:sectionAt(e.seat)
    Object.assign(e.abilities,{manager:40,executive:40})
  }
  const person=companies[0]!.seats[seat]!
  Object.assign(person.abilities,{manager:40+gap,executive:40+gap})
  const stats=companies.map(empty)
  const options=[{firm:1,gain:1}] as Search['options']
  const candidate:Search={person,from:0,options,status:'search',cost:4,horizon:12,priority:.5}
  match(companies,[candidate],1,{external:10,width,internal:false},stats)
  const ids=companies.flatMap(f=>f.seats.map(e=>e.id))
  assert.equal(ids.length,5550)
  assert.equal(new Set(ids).size,5550)
  return {person,stats,companies}
}

test('An advantage of exactly ten points is insufficient for promotion',()=>{
  const {person,stats}=fixture(HEADS,10)
  assert.equal(person.role,'contributor')
  assert.equal(stats[1]!.incoming,1)
  assert.equal(stats[1]!.managerDrops,0)
})
test('A superior entrant displaces one section head and changes the two staff counts by one',()=>{
  const {person,stats,companies}=fixture(HEADS,11)
  assert.equal(person.role,'manager')
  assert.equal(stats[1]!.managerDrops,1)
  assert.deepEqual(companies.map(c=>c.seats.length-HEADS),[999,1001,1000,1000,1000])
})
test('A director appointment makes two demotions and fills the vacancy at origin',()=>{
  const {person,stats,companies}=fixture(10,11)
  assert.equal(person.role,'executive')
  assert.equal(stats[1]!.managerDrops,1)
  assert.equal(stats[1]!.directorDrops,1)
  assert.equal(companies[0]!.seats[10]!.role,'manager')
  assert.equal(companies[0]!.seats[10]!.entered,1)
})
test('No director move at the threshold or at fixed headcount',()=>{
  assert.equal(fixture(10,10).stats[0]!.outgoing,0)
  assert.equal(fixture(10,11,0).stats[0]!.outgoing,0)
})
test('All five firms retain 1,000 contributors when width is zero',()=>{
  const r=simulate(1,{width:0,external:10,internal:false})
  assert(r.stats.every(s=>s.staff===1000 && !s.incoming && !s.outgoing))
})
