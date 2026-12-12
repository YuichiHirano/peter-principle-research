import { writeFileSync } from 'node:fs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { strict as assert } from 'node:assert'
import { gzipSync } from 'node:zlib'
import { DEFAULT_SETUP, LIMIT, startMarket, stepFirms, type Setup } from '../../src/features/arena/game'
import { recordStrength, type Strength } from '../../src/features/arena/strength'

const sensitivity = process.argv.includes('--sensitivity')
const checks = [
  ...[.005,.01,.02].map(mobility=>({mobility})),
  ...[.05,.25].flatMap(mobility=>[{mobility,preference:'promotion' as const},{mobility,cost:15}])
].map(override=>({rho:.5,aptitudeNoise:15,...override}))
const configs = sensitivity ? checks : [0,15].flatMap(aptitudeNoise => [0,.5,.9].flatMap(rho => [0,.05,.25].map(mobility => ({rho, mobility, aptitudeNoise}))))
const workers=8
function run(setup:Setup,swap:boolean) {
  let state = startMarket(setup,swap)
  let stats: Strength[]|undefined
  for (let q=0;q<LIMIT;q++) {
    state = stepFirms(state,setup)
    stats = recordStrength(state,stats)
    assert.equal(stats.reduce((s,f)=>s+f.incoming-f.outgoing,0),0)
    assert.equal(stats.reduce((s,f)=>s+f.starNet,0),0)
    assert.ok(stats.every(f=>Number.isFinite(f.index) && Math.abs(f.frontIndex+f.leadership-f.index)<1e-8))
  }
  return {setup,swap,firms:stats!}
}
type Result = ReturnType<typeof run>
if (isMainThread) {
  const batches = await Promise.all(Array.from({length:workers},(_,lane)=>new Promise<Result[]>((resolve,reject)=>{
    const worker = new Worker(new URL(import.meta.url),{workerData:lane,argv:sensitivity?['--sensitivity']:[]})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',code=>{if(code)reject(new Error('Worker exit '+code))})
  })))
  const rows=batches.flat()
  writeFileSync('research/peter-strength-2026-12/'+(sensitivity?'checks':'runs')+'.jsonl.gz',gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'))
  console.log(rows.length,'markets')
} else {
  const rows:Result[]=[]
  for(const config of configs) {
    for(let seed=1+workerData;seed<=32;seed+=workers) {
      for(const swap of [false,true]) rows.push(run({...DEFAULT_SETUP,...config,seed},swap))
    }
    if(!workerData) console.log(config,rows.length)
  }
  parentPort!.postMessage(rows)
}
