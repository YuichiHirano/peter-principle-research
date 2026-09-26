import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { STUDY, N, MONTHS, design, trajectory, type Condition } from './engine'
const digest = (x: Buffer | string) => createHash('sha256').update(x).digest('hex')
if (!isMainThread) {
  parentPort!.on('message', (condition: Condition | null) => {
    if (!condition) { parentPort!.close(); return }
    const rows = Array.from({ length: N }, (_, i) => trajectory(condition, i)).flat()
    writeFileSync(`${workerData.cache}/${condition.id}.jsonl.gz`, gzipSync(rows.map((x) => JSON.stringify(x)).join('\n') + '\n'))
    parentPort!.postMessage(condition.id)
  })
} else {
  const conditions = design(), out = `research/${STUDY}`
  mkdirSync(out, { recursive: true })
  const files = ['src/domain', 'src/simulation', 'scripts/research/staged'].flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => `${dir}/${f}`)).concat(['scripts/research/register.mjs']).sort()
  const sourceHashes = Object.fromEntries(files.map((f) => [f, digest(readFileSync(f))]))
  const designHash = digest(JSON.stringify({ conditions, N, MONTHS, sourceHashes }))
  const manifest = { studyId: STUDY, studyModel: 'staged-1.0', sharedEngine: 'Peter Lab 2.0.0', createdAt: new Date().toISOString(), sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), sourceHashes, designHash, conditions, n: N, checkpoints: MONTHS, plannedTrajectories: N * conditions.length, primaryMonth: 120, primaryMetric: 'capacity: sum of current-role abilities', optimalBenchmark: 'global linear assignment for identical employees and identical occupied-role counts; ex-post instantaneous bound, not a dynamic policy', primaryContrasts: 'Stage1 random/aptitude vs performance for every rho; stage2 exit vs no-exit for every rho and noise; stage3 every threshold/window vs threshold0/window1 at noise15. Primary month120 capacity only; one Holm family.', exitRule: 'month-start within-role true percentile exceeds observed percentile by threshold; natural exits precede voluntary exits; departures precede evaluation-ranked internal promotion; prior-month reserved hires arrive after promotion', analysis: { bootstrap: 10000, bootstrapSeed: 20260926, fixedN: true, sourceHashIncludes: 'TS engine and runner; Python benchmark and analysis hashes saved separately' } }
  if (process.argv.includes('--plan')) { console.log(JSON.stringify(manifest, null, 2)); process.exit(0) }
  const manifestFile = `${out}/manifest.json`
  if (existsSync(manifestFile)) { const old = JSON.parse(readFileSync(manifestFile, 'utf8')); if (old.designHash !== designHash) throw new Error('Source/design changed: new study ID required') }
  else writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n')
  const cache = `${out}/.cache/${designHash}`; mkdirSync(cache, { recursive: true })
  const pending = conditions.filter((c) => !existsSync(`${cache}/${c.id}.jsonl.gz`))
  const workers = Math.min(4, pending.length), start = Date.now(); let done = conditions.length - pending.length
  console.log(`${STUDY}: ${conditions.length} cells, ${N * conditions.length} trajectories; ${done} cached`)
  await Promise.all(Array.from({ length: workers }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { cache } })
    worker.on('error', reject); worker.on('exit', (code) => code ? reject(new Error(`Exit ${code}`)) : resolve())
    worker.on('message', () => { done++; console.log(`${done}/${conditions.length} cells, ${Math.round((Date.now() - start) / 1000)}s`); worker.postMessage(pending.shift() ?? null) })
    worker.postMessage(pending.shift() ?? null)
  })))
  const raw = Buffer.concat(conditions.map((c) => readFileSync(`${cache}/${c.id}.jsonl.gz`)))
  writeFileSync(`${out}/snapshots.jsonl.gz`, raw)
  writeFileSync(`${out}/completion.json`, JSON.stringify({ trajectories: N * conditions.length, rows: N * conditions.length * MONTHS.length, seconds: (Date.now() - start) / 1000, rawSha256: digest(raw), bytes: raw.length }, null, 2) + '\n')
}
