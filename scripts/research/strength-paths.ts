/** Replay a subset of the original design for the report. No additional seeds. */
import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { LIMIT, startMarket, stepFirms, type Setup } from '../../src/features/arena/game'
import { recordStrength, type Strength } from '../../src/features/arena/strength'
import { getCurrentFit, getFitBand } from '../../src/domain/organization'

const folder='research/peter-strength-2026-12/'
const rows: {setup:Setup;swap:boolean;firms:Strength[]}[] =
  gunzipSync(readFileSync(folder+'runs.jsonl.gz')).toString().trim().split('\n').map(line=>JSON.parse(line))
const paths=[]
for (const {setup,swap,firms} of rows) {
  if (swap || setup.aptitudeNoise!==15 ||
    !(setup.mobility===.05 || (setup.rho===.5 && setup.mobility===0))) continue
  let state=startMarket(setup)
  let stats:Strength[]|undefined
  const original=state.companies.map(c=>new Map(c.seats.flatMap(e=>e?[[e.id,e.role] as const]:[])))
  const periods=[]
  for(let t=1;t<=LIMIT;t++){
    state=stepFirms(state,setup)
    stats=recordStrength(state,stats)
    const all=state.companies
    periods.push(stats.map((f,i)=>{
      const people=all[i]!.seats.filter(e=>!!e)
      const staff=people.filter(e=>e.role==='contributor')
      const lowAt=(cut:number)=>people.filter(e=>e.role!=='contributor' && Math.round(getCurrentFit(e))<cut).length
      assert.equal(lowAt(40),f.low)
      return [f.index,f.low,f.starNet,staff.length,staff.reduce((v,e)=>v+getCurrentFit(e),0)/staff.length,
        lowAt(30),lowAt(50),people.filter(e=>e.role!=='contributor' && getFitBand(getCurrentFit(e))==='low' &&
        original[i]!.get(e.id)===e.role).length]
    }))
  }
  assert.deepEqual(stats,firms)
  paths.push({setup,periods})
}
assert.equal(paths.length,128)
writeFileSync(folder+'paths.json.gz',gzipSync(JSON.stringify({fields:['index','low','starNet','staff','staffMean','low30','low50','originalLow'],paths})))
console.log('Checked terminal values of',paths.length,'replays')
