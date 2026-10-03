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
  const files = ['src/domain', 'src/simulation', 'scripts/research/retention'].flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => `${dir}/${f}`)).concat(['scripts/research/register.mjs']).sort()
  const sourceHashes = Object.fromEntries(files.map((f) => [f, digest(readFileSync(f))]))
  const designHash = digest(JSON.stringify({ conditions, N, MONTHS, sourceHashes }))
  const manifest = { studyId: STUDY, studyModel: 'retention-1.0', sharedEngine: 'Peter Lab 2.0.0', createdAt: new Date().toISOString(), sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), sourceHashes, designHash, conditions, n: N, months: MONTHS, checkpointInterval: 12, plannedTrajectories: N * conditions.length, primaryMonth: 120, primaryMetrics: ['output', 'meanCapacity'], primaryContrasts: '38 policy contrasts and 9 difference-in-differences, each for 2 metrics; 94-test Holm family', protocolSha256: digest(readFileSync(`${out}/protocol.md`)), analysis: { fixedN: true, pairedSeeds: true, interval: 'pointwise Student t 95%', independentUnit: 'market seed, not company or month' } }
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
  writeFileSync(`${out}/trajectories.jsonl.gz`, raw)
  writeFileSync(`${out}/completion.json`, JSON.stringify({ trajectories: N * conditions.length, rows: N * conditions.length * (MONTHS / 12) * 5, seconds: (Date.now() - start) / 1000, rawSha256: digest(raw), bytes: raw.length }, null, 2) + '\n')
}
