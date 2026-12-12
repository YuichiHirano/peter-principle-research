import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { rules, simulate } from './model'

type Run = ReturnType<typeof simulate>
const jobs=rules.flatMap(rule=>Array.from({length:32},(_,i)=>({rule,seed:i+1})))
const workers=8
if(isMainThread) {
  const batches=await Promise.all(Array.from({length:workers},(_,lane)=>new Promise<Run[]>((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:lane})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',code=>{if(code) reject(new Error('Worker exit '+code))})
  })))
  const rows=jobs.map((_,i)=>batches[i%workers]![Math.floor(i/workers)])
  writeFileSync('research/peter-mobility-2026-12/runs.jsonl.gz',gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'))
  console.log('Completed',rows.length,'markets')
} else {
  const rows=[]
  for(let i=workerData;i<jobs.length;i+=workers) {
    const {seed,rule}=jobs[i]!
    rows.push(simulate(seed,rule))
    if(!workerData && rows.length%4===0) console.log('Condition',rows.length/4,'/',rules.length)
  }
  parentPort!.postMessage(rows)
}
