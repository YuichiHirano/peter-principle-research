import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect,it } from 'vitest'
import { DEFAULT_SETUP, LIMIT, startMarket, stepFirms, stepMarket } from './game'
import { COMPARISON_SETUP, initial, nextPeriod } from './trajectory'
import { recordStrength, type Strength } from './strength'
import { production, roleAt, divisionAt, HEADS, DIVISIONS, SIZE } from './enterprise'

it('keeps all five strategies fixed for ten years without employee transfers by default',()=>{
  expect(COMPARISON_SETUP.mobility).toBe(0)
  let run=initial(COMPARISON_SETUP,false)
  for(let i=0;i<40;i++) {
    if(i) run=nextPeriod(run,COMPARISON_SETUP)
    expect(run.state.companies.map(c=>c.policy)).toEqual([.75,1,0,.5,'lottery'])
    const frame=run.frames[i]!
    expect(frame.people).toHaveLength(0)
    expect(frame.match.moves).toHaveLength(0)
    expect(frame.firms).toEqual(frame.closed)
  }
  expect(run.state.turn).toBe(LIMIT)
})

it('uses the same matching, teams and promotions for fast study and interactive markets',()=>{
  for(const setup of [
    {...DEFAULT_SETUP,mobility:0}, {...DEFAULT_SETUP,aptitudeNoise:15,mobility:.05},
    {...DEFAULT_SETUP,search:'first' as const}, {...DEFAULT_SETUP,preference:'promotion' as const}
  ]){
    let study=startMarket(setup),live=study
    for(let i=0;i<3;i++) {
      live=stepMarket(live,setup).state
      study=stepFirms(study,setup)
      expect(JSON.stringify(study)).toBe(JSON.stringify(live))
    }
  }
},30000)

it('uses opening production, then measures end-of-period misfit and balanced flows',()=>{
  const setup=DEFAULT_SETUP
  let run=initial(setup)
  let baseline=startMarket({...setup,mobility:0})
  let closed:Strength[]|undefined
  for(let i=0;i<14;i++) {
    if(i) run=nextPeriod(run,setup)
    baseline=stepFirms(baseline,{...setup,mobility:0})
    closed=recordStrength(baseline,closed)
    const frame=run.frames[i]!
    expect(frame.closed).toEqual(closed)
    expect(frame.firms.reduce((s,f)=>s+f.starNet,0)).toBe(0)
    expect(frame.firms.reduce((s,f)=>s+f.incoming-f.outgoing,0)).toBe(0)
    frame.firms.forEach((f,j)=>{
      if(!i) expect(f.index).toBeCloseTo(100,9)
      const heads=frame.chairs[j]!.filter(e=>!!e)
      expect(f.heads).toBe(heads.length)
      expect(f.low).toBe(heads.filter(e=>Math.round(e.abilities[e.role])<40).length)
      expect(f.index).toBeCloseTo(f.frontIndex+f.leadership,9)
      expect(f.index).toBeCloseTo(f.output*100/((i+1)*run.state.base),9)
    })
  }
  const replay=nextPeriod({...run,at:0},setup)
  expect(replay.at).toBe(1)
  expect(replay.frames).toBe(run.frames)
},30000)

it('reproduces the published 10-year trajectory in the player',()=>{
  const data=gunzipSync(readFileSync('research/peter-strength-2026-12/runs.jsonl.gz')).toString().trim().split('\n')
  const setup={...DEFAULT_SETUP,mobility:.05,aptitudeNoise:15}
  const target=data.map(line=>JSON.parse(line)).find(r=>!r.swap && r.setup.seed===setup.seed &&
    r.setup.rho===setup.rho && r.setup.mobility===setup.mobility && r.setup.aptitudeNoise===setup.aptitudeNoise)
  let run=initial(setup)
  for(let i=1;i<LIMIT;i++) run=nextPeriod(run,setup)
  const firms=run.frames.at(-1)!.firms
  firms.forEach((firm,i)=>{
    for(const key of Object.keys(firm) as (keyof Strength)[]) expect(firm[key]).toBeCloseTo(target.firms[i][key],6)
  })
},60000)

it('places 5,550 people in ten divisions per company with no endogenous management above directors',()=>{
  const market=startMarket(DEFAULT_SETUP)
  const ids=new Set<string>()
  for(const firm of market.companies) {
    const positions=firm.seats
    expect(positions.length).toBe(1110)
    expect(['contributor','manager','executive'].map(r=>positions.filter(e=>e?.role===r).length)).toEqual([1000,100,10])
    expect(positions.every((e,i)=>e?.role===roleAt(i) && e.seat===i)).toBe(true)
    for(let d=0;d<10;d++) expect(positions.filter(e=>divisionAt(e!.seat)===d).length).toBe(111)
    positions.forEach(e=>ids.add(e!.id))
  }
  expect(ids.size).toBe(5550)
  const seats=market.companies[0]!.seats.map(e=>({...e!,abilities:{contributor:50,manager:50,executive:50}}))
  expect(production(seats)).toEqual({front:150000,output:150000})
  seats[0]!.abilities.executive=100
  expect(production(seats).output).toBeCloseTo(151500)
  seats[DIVISIONS]!.abilities.manager=100
  expect(production(seats).output).toBeCloseTo(151830)
  seats[SIZE-1]!.abilities.contributor=100
  expect(production(seats).output).toBeCloseTo(151980)
  expect(HEADS).toBe(110)
})
