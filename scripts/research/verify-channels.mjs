// Independent check from saved outcomes. No imports from the study runner.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const folder = 'research/peter-channels-2026-12/'
const rows = gunzipSync(readFileSync(folder+'runs.jsonl.gz')).toString().trim().split('\n').map(line => JSON.parse(line))
const points = JSON.parse(readFileSync(folder+'points.json','utf8'))
assert.equal(points.length,21*64)
const cells = JSON.parse(readFileSync(folder+'summary.json','utf8'))
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, `${a} != ${b}`)
const rates = [0,.0025,.005,.01,.02,.05,.15]
assert.equal(rows.length,22*64)
assert.equal(cells.length,22)
for (let i = 0; i < cells.length; i++) {
  const cell = cells[i]
  const group = rows.filter(r => r.index === i)
  assert.equal(cell.series, Math.floor(i/7))
  assert.equal(cell.rate, i === 21 ? .15 : rates[i%7])
  assert.deepEqual(group.map(r => r.replicate), Array.from({ length:64 }, (_,j) => j+1))
  const values = { total: [-1,0,0,1], selection: [-1,0,1,0], outlook: [-1,1,0,0], interaction: [1,-1,-1,1] }
  let privateLossMarketGain = 0
  for (const r of group) {
    assert.equal(r.rate,cell.rate)
    assert.equal(r.series,cell.series)
    assert.ok(r.base > 0)
    assert.equal(r.worlds.length,4)
    const [a,b,c,d] = r.worlds
    if (r.rate === 0 || i === 21) {
      assert.deepEqual(a,b)
      assert.deepEqual(c,d)
      if (i === 21) assert.deepEqual(a,d)
    }
    for (const w of r.worlds) {
      close(w.own + w.rivals,w.market)
      assert.ok(w.own > 0 && w.rivals > 0 && Number.isInteger(w.exits) && w.exits >= 0)
      if (r.rate === 0) assert.equal(w.exits,0)
    }
    if (i < 21) {
      const [series,rate,seed,x,y] = points[64*i+r.replicate-1]
      assert.deepEqual([series,rate,seed], [r.series,r.rate,r.replicate])
      for (const [plotted, field] of [[x,'own'],[y,'market']]) {
        const effect = (d[field] - a[field])*100/r.base
        assert.ok(Math.abs(plotted-effect) < .0000051)
        assert.equal(Math.sign(plotted),Math.sign(effect))
      }
    }
    if (d.own < a.own && d.market > a.market) privateLossMarketGain++
  }
  for (const k of ['own','market','rivals','exits']) {
    const stats = cell[k]
    close(stats.selection.mean + stats.outlook.mean + stats.interaction.mean, stats.total.mean)
    for (const [name, coeff] of Object.entries(values)) {
      const diffs = group.map(r => coeff.reduce((v,c,j) => v + c*r.worlds[j][k],0) / (k === 'exits' ? 1 : r.base/100))
      let m = 0, ss = 0
      diffs.forEach((v,j) => { const old = m; m += (v-old)/(j+1); ss += (v-old)*(v-m) })
      const se = Math.sqrt(ss / (63*64))
      close(stats[name].mean,m)
      close(stats[name].se,se)
      close(stats[name].low,m - 1.96*se)
      close(stats[name].high,m + 1.96*se)
      assert.equal(stats[name].wins,diffs.filter(v => v > 1e-8).length)
      assert.equal(stats[name].losses,diffs.filter(v => v < -1e-8).length)
      assert.equal(stats[name].draws,diffs.filter(v => Math.abs(v) <= 1e-8).length)
    }
  }
  console.log(`Series ${cell.series} / ${cell.rate*100}%: own < 0 and market > 0 in ${privateLossMarketGain}/64 pairs`)
}
console.log('Verified 5632 markets, 352 sets of paired estimates.')
