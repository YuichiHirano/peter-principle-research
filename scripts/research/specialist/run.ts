import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { settings, simulate } from './model'

type Run = ReturnType<typeof simulate>
const jobs=settings.flatMap(config=>Array.from({length:320},(_,i)=>({config,seed:1+Math.floor(i/10),rotation:i%10})))
const workers=8
if(isMainThread) {
  const batches=await Promise.all(Array.from({length:workers},(_,lane)=>new Promise<Run[]>((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:lane})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',code=>{if(code) reject(new Error('Worker exit '+code))})
  })))
  const rows=jobs.map((_,i)=>batches[i%workers]![Math.floor(i/workers)]!)
  writeFileSync('research/peter-specialist-2026-12/runs.jsonl.gz',gzipSync(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'))
  console.log('Completed',rows.length,'markets')
} else {
  const rows=[]
  for(let i=workerData;i<jobs.length;i+=workers) {
    const {seed,rotation,config}=jobs[i]!
    rows.push(simulate(seed,rotation,config))
    if(!workerData && rows.length%10===0) console.log('Worker 1:',rows.length,'of',jobs.length/workers)
  }
  parentPort!.postMessage(rows)
}
