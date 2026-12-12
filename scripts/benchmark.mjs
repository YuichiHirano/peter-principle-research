// Run after pnpm run build. Exercises the exact bundled browser worker with a Node message adapter.
import { Worker } from 'node:worker_threads'
import { readdir } from 'node:fs/promises'
import { cpus, platform, release, totalmem } from 'node:os'
const name = (await readdir(new URL('../dist/assets/', import.meta.url))).find(n => n.startsWith('batch.worker-'))
if (!name) throw new Error('Run pnpm run build first')
const bundle = new URL('../dist/assets/' + name, import.meta.url).href
const source = `const {parentPort}=require('node:worker_threads');globalThis.postMessage=m=>parentPort.postMessage(m);import(${JSON.stringify(bundle)}).then(()=>parentPort.on('message',data=>globalThis.onmessage({data})));`
const request = { id: 1, count: 100, experiment: { config: { seed: 'benchmark-v3', correlation: .5, duration: 40 }, policyA: { promotion: 'performance' }, policyB: { promotion: 'random' } } }
let peakRss = process.memoryUsage().rss
const timer = setInterval(() => { peakRss = Math.max(peakRss, process.memoryUsage().rss) }, 20)
const task = new Worker(source, { eval: true })
const start = performance.now()
let rows = 0
await new Promise((resolve,reject) => { task.on('error',reject); task.on('message',m=>{if(m.error)reject(Error(m.error));if(m.row)rows++;if(m.done)resolve()});task.postMessage(request) })
const elapsedMs = performance.now() - start
await task.terminate(); clearInterval(timer)
const cancelTask = new Worker(source, { eval: true }); cancelTask.postMessage(request)
await new Promise(r=>setTimeout(r,100))
const cancelStart = performance.now(); await cancelTask.terminate()
console.log(JSON.stringify({date:new Date().toISOString(),cpu:cpus()[0].model,platform:platform()+' '+release(),memoryGiB:totalmem()/2**30,node:process.version,pairs:rows,turns:40,years:10,elapsedMs,processPeakRssMiB:peakRss/2**20,cancelMs:performance.now()-cancelStart},null,2))
