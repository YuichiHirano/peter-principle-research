import { expect,it } from 'vitest'
import { clearMarket, compareLimits, DEFAULT_SETUP, FIRMS, openings, startMarket, stepMarket, sum, type Search } from './game'

const setup = DEFAULT_SETUP
it('counts independent vacancies and certain retirements',()=>{
  expect(openings([0,1,.5,.5])).toEqual([0,.25,.5,.25,0])
  expect(openings([])).toEqual([1])
})

function candidate(id:string,skill:number,from:number,prefs:number[]):Search {
  return {person:{id,name:id,role:'contributor',teamId:'T01',birthTurn:-120,entryType:'initial',
    abilities:{contributor:skill,manager:50,executive:50}},from,priority:.5,horizon:12,status:'search',cost:4,
    options:[...prefs,...FIRMS.map((_,i)=>i).filter(i=>!prefs.includes(i))].map((firm,i)=>({
      firm,rank:1,seats:firm===1 || firm===2 ? 1 : 0,evaluation:50,chance:0,utility:50-i,gain:i<prefs.length ? 10-i : 0
    })) }
}
it('uses remaining offers, respects employer priority and releases seats one wave later',()=>{
  const a=candidate('a',90,0,[1]),b=candidate('b',50,3,[1,2]),c=candidate('c',80,4,[0])
  const result=clearMarket([b,c,a],'ranked')
  expect(result.moves.map(m=>[m.id,m.to,m.wave])).toEqual([['a',1,1],['b',2,1],['c',0,2]])
  expect(result.attempts.b![0]!.outcome).toBe('lost')
  expect(clearMarket([a,b,c],'ranked')).toEqual(result)
  expect(clearMarket([a,b,c],'first').moves.map(m=>m.id)).toEqual(['a','c'])
  expect(clearMarket([candidate('d',90,3,[])],'ranked').moves).toEqual([])
})

it('lets one person wait for a chain vacancy while rivals retain their strategies',()=>{
  const people=[candidate('a',90,3,[1]),candidate('b',50,0,[1,2]),candidate('c',80,1,[3]),candidate('d',40,4,[2])]
  const match=clearMarket(people,'ranked')
  const rows=compareLimits(people,'ranked',match,'b')
  expect(rows.map(r=>[r.limit,r.current,r.move?.to,r.move?.wave,r.gain,r.others])).toEqual([
    [0,false,undefined,undefined,0,1],[1,false,1,3,10,1],[2,true,2,1,9,0]
  ])
  expect(match).toEqual(clearMarket(people,'ranked'))
})

it('holds all policies fixed, preserves workers and only accepts strict personal improvements',()=>{
  let state=startMarket(setup)
  const companies=(s:typeof state)=>s.companies
  const policies=companies(state).map(c=>c.policy)
  const priorities=new Map<string,number>()
  let fallback=0
  for(let q=0;q<4;q++){
    const result=stepMarket(state,setup)
    state=result.state
    const {people,match,updatedGain,flows}=result.frame
    const firms=companies(state)
    expect(firms.map(c=>c.policy)).toEqual(policies)
    const all=firms.flatMap(c=>c.seats.filter(e=>!!e))
    expect(new Set(all.map(e=>e.name)).size).toBe(people.length)
    expect(new Set(all.map(e=>e.id)).size).toBe(people.length)
    expect(new Set(match.moves.map(m=>m.id)).size).toBe(match.moves.length)
    expect(sum(flows.flat())).toBe(match.moves.length)
    for(const s of people) {
      if(priorities.has(s.person.id) && priorities.get(s.person.id)!==s.priority) throw new Error('preference drift')
      priorities.set(s.person.id,s.priority)
    }
    const indexed=new Map(people.map(s=>[s.person.id,s]))
    for(const m of match.moves){
      const s=indexed.get(m.id)!
      const opt=s.options.find(o=>o.firm===m.to)!
      expect(s.status).toBe('search')
      expect(m.gain).toBeGreaterThan(0)
      expect(opt.gain).toBeCloseTo(s.priority*opt.chance+(1-s.priority)*opt.evaluation-setup.cost-s.options.find(o=>o.firm===s.from)!.utility,9)
      expect(firms[m.to]!.seats.find(e=>e?.id===m.id)?.abilities).toEqual(s.person.abilities)
      expect(Number.isFinite(updatedGain[m.id])).toBe(true)
      if(m.preference>1) fallback++
    }
  }
  expect(fallback).toBeGreaterThan(0)
},20000)
it('disables voluntary movement when search is off or moving costs outweigh all offers',()=>{
  for(const cfg of [{...setup,mobility:0},{...setup,cost:100}]){
    expect(stepMarket(startMarket(cfg),cfg).frame.match.moves).toHaveLength(0)
  }
})
