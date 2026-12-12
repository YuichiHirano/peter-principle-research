// Supplementary comparison after seeing the no-transfer control.
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { DEFAULT_SETUP, LIMIT, startMarket, stepFirms } from '../../../src/features/arena/game'
import { DIVISIONS, HEADS, type Firm } from '../../../src/features/arena/enterprise'
import { getFitBand } from '../../../src/domain/organization'
import { empty, qualifies, simulate } from './model'

const source=gunzipSync(readFileSync('research/peter-strength-2026-12/runs.jsonl.gz'))
  .toString().trim().split('\n').map(line=>JSON.parse(line))
  .filter(r=>!r.swap && r.setup.mobility===.05 && r.setup.rho===.5 && r.setup.aptitudeNoise===15)
assert.equal(source.length,32)

function review(f:Firm,turn:number) {
  let drops=0
  const candidates=f.incoming.filter(e=>e.role==='contributor')
    .sort((a,b)=>b.abilities.contributor-a.abilities.contributor || a.id.localeCompare(b.id))
  for(const e of candidates) {
    const low=f.seats.slice(DIVISIONS,HEADS).filter(p=>p && p.entered!==turn)
      .sort((a,b)=>a!.abilities.manager-b!.abilities.manager || a!.id.localeCompare(b!.id))[0]
    if(!low || !qualifies(e,low,10)) continue
    f.seats[low.seat]={...e,role:'manager',seat:low.seat,teamId:low.teamId}
    f.seats[e.seat]={...low,role:'contributor',seat:e.seat,teamId:e.teamId,entered:turn}
    drops++
  }
  return drops
}

function original(seed:number,external:number|null) {
  const setup={...DEFAULT_SETUP,seed,mobility:.05,aptitudeNoise:15}
  let state=startMarket(setup)
  const stats=state.companies.map(empty)
  for(let t=1;t<=LIMIT;t++) {
    state.companies.forEach((f,i)=>{stats[i]!.personQuarters+=f.seats.filter(Boolean).length})
    state=stepFirms(state,setup)
    const ids=new Set<string>()
    state.companies.forEach((f,i)=>{
      const s=stats[i]!
      s.incoming+=f.incoming.length
      s.outgoing+=f.outgoing.length
      s.production+=f.output
      if(external!==null) s.managerDrops+=review(f,t)
      s.managerHires=s.managerDrops
      s.staff=0
      for(const e of f.seats) {
        if(!e) continue
        assert(!ids.has(e.id))
        ids.add(e.id)
        if(e.role==='contributor') s.staff++
        else if(getFitBand(e.abilities[e.role])==='low') {
          if(e.role==='manager') s.lowManagers++
          else s.lowDirectors++
        }
      }
      assert.equal(f.seats.slice(0,HEADS).filter(Boolean).length,HEADS)
    })
  }
  if(external===null) {
    const stored=source.find(r=>r.setup.seed===seed).firms
    stats.forEach((s,i)=>{
      assert.equal(s.production,stored[i].output)
      assert.equal(s.lowManagers+s.lowDirectors,stored[i].lowPeriods)
      assert.equal(s.incoming,stored[i].incoming)
    })
  }
  return {seed,base:state.base,external,stats,legacy:true}
}

const rows=[]
for(let seed=1;seed<=32;seed++) {
  rows.push(original(seed,null),original(seed,10),
    simulate(seed,{width:200,external:10,internal:false},true))
}
writeFileSync('research/peter-mobility-2026-12/reference.jsonl.gz',
  gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'))
console.log('96 supplementary runs including 32 verified reproductions')
