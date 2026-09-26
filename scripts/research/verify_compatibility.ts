import assert from 'node:assert/strict'
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { createGunzip } from 'node:zlib'
import { MODEL_VERSION } from '../../src/domain/organization'
import { importFile } from '../../src/persistence/files'
import { advanceMonth } from '../../src/simulation/month'
import { makeDesign } from './design'
import { trajectory } from './trajectory'

// Compare every retained policy cell at seed 0 to frozen model-1.0 observations.
if (String(MODEL_VERSION) !== '1.1.0') throw new Error('旧モデル1.0/1.1専用の互換性検査です。Git 90019b6のコードで実行してください。モデル2.0の検証は npm run research:verify。')
const directory = 'research/peter-lab-2026-09'
const historical = new Map<string, unknown>()
const input = createInterface({ input: createReadStream(`${directory}/raw.jsonl.gz`).pipe(createGunzip()), crlfDelay: Infinity })
for await (const line of input) {
  const row = JSON.parse(line)
  if (row.replicate !== 0 || row.family === 'training' || row.method === 'grove') continue
  assert.equal(row.trainingCost, 0)
  delete row.trainingCost
  historical.set(`${row.environment}:${row.method}:${row.month}`, row)
}
let checked = 0
for (const environment of makeDesign()) for (const method of environment.policies) {
  for (const row of trajectory(environment, method, 0)) {
    assert.deepEqual(row, historical.get(`${row.environment}:${row.method}:${row.month}`))
    checked++
  }
}
assert.equal(checked, 432)
assert.equal(checked, historical.size)
const examples = JSON.parse(readFileSync(`${directory}/replay-examples.json`, 'utf8'))
for (const example of examples) {
  let { a, b } = importFile(readFileSync(`${directory}/replay/${example.file}`, 'utf8'))
  for (let month = 0; month < 120; month++) { a = advanceMonth(a); b = advanceMonth(b) }
  assert.ok(Math.abs(a.totals.netOutput - example.expectedA120) < 1e-6)
  assert.ok(Math.abs(b.totals.netOutput - example.expectedB120) < 1e-6)
}
const result = { checkedAt: new Date().toISOString(), modelVersion: MODEL_VERSION, sourceModel: '1.0.0',
  cells: 144, replicatesPerCell: 1, checkpointsPerCell: 3, matchedRows: checked, replayPairs: examples.length,
  comparison: 'Exact equality of every retained output field at replicate 0; legacy trainingCost verified zero and omitted. Four imported replay pairs match stored net output within 1e-6.' }
writeFileSync(`${directory}/compatibility.json`, JSON.stringify(result, null, 2) + '\n')
console.log(result)
