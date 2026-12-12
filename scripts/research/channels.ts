import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { strict as assert } from 'node:assert'
import { advanceWithOutlook, channelConfig, CHANNEL_TURNS, contrasts, MOBILITY, REPLICATES, SERIES, summarize } from '../../src/simulation/channels'
import { createOrganization } from '../../src/simulation/initialize'
import { advanceTurn, createSimulation, measurePerformance } from '../../src/simulation/turn'

const cases = SERIES.flatMap((group, series) => (group.correlation === 1 ? [.15] : MOBILITY).map(rate => ({ series, rate })))
const rules = [{ promotion: 'performance' }, { promotion: 'aptitude' }] as const
function run(index: number, replicate: number) {
  const { series, rate } = cases[index]!
  const initial = createOrganization(channelConfig(series, rate, replicate))
  const base = measurePerformance(initial).grossOutput * CHANNEL_TURNS
  const worlds = rules.flatMap(selection => rules.map(outlook => {
    let s = createSimulation(initial, selection)
    for (let t = 0; t < CHANNEL_TURNS; t++) {
      s = selection === outlook ? advanceTurn(s) : advanceWithOutlook(s, outlook)
    }
    const own = s.totals.grossOutput
    const rivals = s.rivals!.reduce((sum, r) => sum + r.simulation.totals.grossOutput, 0)
    const exits = s.reports.reduce((sum, r) => sum + r.highAbilityDepartures, 0)
    return { own, rivals, market: own + rivals, exits }
  }))
  if (rate === 0 || initial.config.correlation === 1) {
    assert.deepEqual(worlds[0], worlds[1])
    assert.deepEqual(worlds[2], worlds[3])
    if (initial.config.correlation === 1) assert.deepEqual(worlds[0], worlds[2])
  }
  return { index, series, rate, replicate, base, worlds }
}
type Result = ReturnType<typeof run>
function aggregate(rows: Result[]) {
  assert.equal(rows.length, REPLICATES)
  const metric = (field: keyof Result['worlds'][number]) => {
    const effects = rows.map(({ worlds, base }) => {
      const value = (i: number) => worlds[i]![field] * (field === 'exits' ? 1 : 100 / base)
      return contrasts([value(0), value(1), value(2), value(3)])
    })
    const stats = (key: keyof typeof effects[number]) => summarize(effects.map(e => e[key]))
    return { total: stats('total'), selection: stats('selection'), outlook: stats('outlook'), interaction: stats('interaction') }
  }
  return { ...cases[rows[0]!.index]!, own: metric('own'), rivals: metric('rivals'), market: metric('market'), exits: metric('exits') }
}

if (isMainThread) {
  const batches = await Promise.all(Array.from({ length: 4 }, (_, lane) => new Promise<Result[]>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: lane })
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', code => { if (code) reject(new Error('Worker exit ' + code)) })
  })))
  const rows = batches.flat().sort((a,b) => a.index - b.index || a.replicate - b.replicate)
  const summary = cases.map((_, i) => aggregate(rows.filter(r => r.index === i)))
  const folder = 'research/peter-channels-2026-12/'
  writeFileSync(folder + 'runs.jsonl.gz', gzipSync(rows.map(r => JSON.stringify(r)).join('\n') + '\n'))
  writeFileSync(folder + 'summary.json', JSON.stringify(summary, null, 2) + '\n')
  console.table(summary.map(({ series, rate, own, market }) => ({ series, rate, total: own.total.mean, selection: own.selection.mean, outlook: own.outlook.mean, interaction: own.interaction.mean, market: market.total.mean })))
} else {
  const rows: Result[] = []
  for (let index = 0; index < cases.length; index++) {
    for (let i = workerData + 1; i <= REPLICATES; i += 4) rows.push(run(index, i))
    if (!workerData) console.log(index + 1, '/', cases.length)
  }
  parentPort!.postMessage(rows)
}
