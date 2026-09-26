import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, renameSync } from 'node:fs'
import { resolve, relative } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { gzipSync, gunzipSync } from 'node:zlib'
import { cpus } from 'node:os'
import { MODEL_VERSION } from '../../src/domain/organization'
import { makeDesign, STUDY_ID, MASTER_SEED, CHECKPOINTS, type Environment } from './design'
import { trajectory } from './trajectory'

const root = process.cwd(), output = resolve(root, 'research', STUDY_ID)
const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')
const environments = makeDesign()
type Task = { environment: Environment; start: number; end: number; id: string }
const tasks: Task[] = environments.flatMap((environment) => Array.from({ length: Math.ceil(environment.n / 16) }, (_, block) => ({ environment, start: block * 16, end: Math.min(environment.n, (block + 1) * 16), id: `${environment.id}-${block}` })))
if (!isMainThread) {
  parentPort!.on('message', (task: Task | null) => {
    if (!task) { parentPort!.close(); return }
    const rows = []
    for (let i = task.start; i < task.end; i++) for (const method of task.environment.policies) rows.push(...trajectory(task.environment, method, i))
    const path = resolve(workerData.cache, `${task.id}.jsonl.gz`)
    writeFileSync(`${path}.tmp`, gzipSync(rows.map((row) => JSON.stringify(row)).join('\n') + '\n'))
    renameSync(`${path}.tmp`, path)
    parentPort!.postMessage({ id: task.id, rows: rows.length })
  })
} else {
  mkdirSync(output, { recursive: true })
  const sourceDirs = ['src/domain', 'src/simulation', 'scripts/research']
  const files = sourceDirs.flatMap((dir) => readdirSync(resolve(root, dir)).filter((f) => /\.(ts|mjs)$/.test(f) && !f.endsWith('.test.ts')).map((f) => `${dir}/${f}`)).sort()
  const sourceHashes = Object.fromEntries(files.map((f) => [f, digest(readFileSync(resolve(root, f)))]))
  const designHash = digest(JSON.stringify({ environments, MASTER_SEED, sourceHashes }))
  const manifestPath = resolve(output, 'manifest.json')
  const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null
  if (previous && previous.designHash !== designHash) throw new Error('Design/source changed: use a new study ID; do not overwrite an existing study')
  const manifest = previous ?? { studyId: STUDY_ID, designHash, createdAt: new Date().toISOString(), sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), sourceHashes, modelVersion: MODEL_VERSION, nodeVersion: process.version, masterSeed: MASTER_SEED, checkpoints: CHECKPOINTS, environments, plannedTrajectories: environments.reduce((s, e) => s + e.n * e.policies.length, 0), analysis: { primaryOutcome: 'cumulative output at month 120', baseline: 'performance', primaryFamily: 'selection', allPrespecifiedContrasts: 'Every nonbaseline policy vs performance within environment, at 36/120/240 months', multiplicity: 'Holm over all output contrasts and all three checkpoints', confidenceIntervals: 'Pointwise Student t and 10,000 paired bootstrap resamples', replicateUnit: 'five-company market seed; focal policies and conditions share keyed random inputs', winsTolerance: 1e-6, bootstrapSeed: 20260914, missingPolicy: 'Fail on nonfinite outputs; nullable rates reported with denominators', stopping: 'Fixed n, no significance-dependent extension' } }
  if (process.argv.includes('--plan')) { console.log(JSON.stringify({ environments: environments.length, tasks: tasks.length, trajectories: manifest.plannedTrajectories, months: manifest.plannedTrajectories * 240, plannedManifest: relative(root, manifestPath), organizationMonths: manifest.plannedTrajectories * 240 * 5 })); process.exit(0) }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
  const cache = resolve(output, '.cache', designHash)
  mkdirSync(cache, { recursive: true })
  let completed = 0, lastLog = 0
  const pending = tasks.filter((task) => {
    const path = resolve(cache, `${task.id}.jsonl.gz`)
    if (!existsSync(path)) return true
    const rows = gunzipSync(readFileSync(path)).toString().trim().split('\n').map((line) => JSON.parse(line))
    if (rows.length !== (task.end - task.start) * task.environment.policies.length * CHECKPOINTS.length || rows.some((r) => r.environment !== task.environment.id || r.replicate < task.start || r.replicate >= task.end)) throw new Error(`Invalid cached task ${task.id}`)
    completed++; return false
  })
  const workerCount = Math.min(4, Math.max(1, cpus().length - 1), pending.length)
  const start = Date.now()
  console.log(`Study ${STUDY_ID}: ${manifest.plannedTrajectories} trajectories; ${completed}/${tasks.length} cached tasks; ${workerCount} workers`)
  await Promise.all(Array.from({ length: workerCount }, () => new Promise<void>((done, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { cache } })
    worker.on('error', reject)
    worker.on('exit', (code) => code ? reject(new Error(`Worker exited ${code}`)) : done())
    worker.on('message', () => {
      completed++
      if (Date.now() - lastLog > 20000 || completed === tasks.length) { console.log(`${completed}/${tasks.length} tasks (${Math.round((Date.now() - start) / 1000)}s)`); lastLog = Date.now() }
      worker.postMessage(pending.shift() ?? null)
    })
    worker.postMessage(pending.shift() ?? null)
  })))
  const raw = Buffer.concat(tasks.map((task) => readFileSync(resolve(cache, `${task.id}.jsonl.gz`))))
  writeFileSync(resolve(output, 'raw.jsonl.gz'), raw)
  const completion = { completedAt: new Date().toISOString(), invocationSeconds: (Date.now() - start) / 1000, tasks: tasks.length, trajectories: manifest.plannedTrajectories, rows: manifest.plannedTrajectories * CHECKPOINTS.length, marketMonths: manifest.plannedTrajectories * 240, organizationMonths: manifest.plannedTrajectories * 240 * 5, rawSha256: digest(raw), bytes: raw.length, workers: workerCount }
  writeFileSync(resolve(output, 'completion.json'), JSON.stringify(completion, null, 2) + '\n')
  console.log(JSON.stringify(completion))
}
