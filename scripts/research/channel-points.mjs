import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const folder = 'research/peter-channels-2026-12/'
const rows = gunzipSync(readFileSync(folder+'runs.jsonl.gz')).toString().trim().split('\n').map(line => JSON.parse(line))
// Compact seed-level effects for the browser. Keep five decimal places for plotting.
const points = rows.filter(r => r.series < 3).map(({ series, rate, replicate, base, worlds }) => {
  const delta = key => Number(((worlds[3][key] - worlds[0][key]) * 100 / base).toFixed(5))
  return [series,rate,replicate,delta('own'),delta('market')]
})
writeFileSync(folder+'points.json', '[\n'+points.map(p => JSON.stringify(p)).join(',\n')+'\n]\n')
