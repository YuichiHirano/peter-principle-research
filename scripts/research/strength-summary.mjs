import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const dir = 'research/peter-strength-2026-12/'
const runs = gunzipSync(readFileSync(dir+'runs.jsonl.gz')).toString().trim().split('\n').map(line=>JSON.parse(line))
const checks = gunzipSync(readFileSync(dir+'checks.jsonl.gz')).toString().trim().split('\n').map(line=>JSON.parse(line))
const n=32
assert.equal(checks.length,7*2*n)
assert.equal(runs.length,n*3*3*2*2)
const sum = xs => xs.reduce((a,b)=>a+b,0)
const mean = xs => sum(xs)/xs.length
function stats(xs) {
  const avg=mean(xs)
  const se=Math.sqrt(sum(xs.map(x=>(x-avg)**2))/(n*(n-1)))
  return {mean:avg,se,wins:xs.filter(v=>v>1e-8).length,losses:xs.filter(v=>v< -1e-8).length}
}
function get(rho,mobility,aptitudeNoise,swap,source=runs,cost=4,preference='individual') {
  const rows=source.filter(r=>r.setup.cost===cost && r.setup.preference===preference && r.setup.rho===rho && r.setup.mobility===mobility && r.setup.aptitudeNoise===aptitudeNoise && r.swap===swap).sort((a,b)=>a.setup.seed-b.setup.seed)
  assert.equal(rows.length,n)
  rows.forEach(({setup,firms},i)=>{
    assert.equal(setup.seed,i+1)
    assert.equal(setup.search,'ranked')

    assert.equal(firms.length,5)
    assert.equal(sum(firms.map(f=>f.incoming-f.outgoing)),0)
    assert.equal(sum(firms.map(f=>f.starNet)),0)
    for(const f of firms){
      assert.equal(f.heads,110)
      assert.equal(f.headPeriods,4400)
      assert.equal(f.lowManagers+f.lowDirectors,f.low)
      assert.ok(Object.values(f).every(Number.isFinite))
      assert.ok(Math.abs(f.index-f.frontIndex-f.leadership)<1e-7)
      assert.ok(f.low<=f.heads && f.lowPeriods<=f.headPeriods && f.lowPromoted<=f.promoted)
      if(!mobility) assert.equal(f.incoming+f.outgoing,0)
    }
  })
  return rows.map(r=>r.firms)
}
const cells=[]
for(const noise of [0,15]) for(const rho of [0,.5,.9]) for(const mobility of [0,.05,.25]) {
  const sample = get(rho,mobility,noise,false)
  const swapped = get(rho,mobility,noise,true)
  const closed = get(rho,0,noise,false)
  const swappedClosed = get(rho,0,noise,true)
  const firms=sample[0].map((_,i)=>{
    const avg = key => mean(sample.map(row=>row[i][key]))
    const change = key => mean(sample.map((row,j)=>row[i][key]-closed[j][i][key]))
    const values = Object.fromEntries(Object.keys(sample[0][i]).map(k=>[k,avg(k)]))
    const mobilityGain=stats(sample.map((row,j)=>row[i].index-closed[j][i].index))
    return {...values,mobilityGain,frontGain:change('frontIndex'),leadGain:change('leadership'),
      first:sample.filter(row=>row[i].index===Math.max(...row.map(f=>f.index))).length}
  })
  const gap = (row,key='index')=>row[2][key]-row[1][key]
  const effect = (a,b,key)=>a.map((row,j)=>(gap(row,key)-gap(b[j],key))/2)
  const paired = effect(sample,swapped,'index')
  const baseline = effect(closed,swappedClosed,'index')
  const direct = stats(sample.map(row=>gap(row)))
  const balanced = stats(paired)
  const interaction = stats(paired.map((v,i)=>v-baseline[i]))
  const front = mean(effect(sample,swapped,'frontIndex'))
  const leadership = mean(effect(sample,swapped,'leadership'))
  const upper = mean(effect(sample,swapped,'low'))
  const stars = mean(effect(sample,swapped,'starNet'))
  const sector = stats(sample.map((row,j)=>mean(row.map((f,i)=>f.index-closed[j][i].index))))
  assert.ok(Math.abs(front+leadership-balanced.mean)<1e-8)
  cells.push({rho,mobility,noise,n,firms,direct,balanced,interaction,front,leadership,upper,stars,sector})
}
const sensitivity=[]
for (const mobility of [.005,.01,.02,.05,.25]) {
  const options=mobility<.05?[[4,'individual']]:[[4,'promotion'],[15,'individual']]
  for(const [cost,preference] of options) {
    const rows=[false,true].map(swap=>get(.5,mobility,15,swap,checks,cost,preference))
    const paired=rows[0].map((f,i)=>(f[2].index-f[1].index+rows[1][i][1].index-rows[1][i][2].index)/2)
    sensitivity.push({mobility,cost,preference,...stats(paired)})
  }
}
console.table(sensitivity)
for (const [file,items] of [['summary',cells],['sensitivity',sensitivity]]) {
const data=JSON.stringify(items,(_,v)=>typeof v==='number'?Number(v.toFixed(6)):v)+'\n'
if (process.argv.includes('--verify')) assert.equal(data,readFileSync(dir+file+'.json','utf8'))
else writeFileSync(dir+file+'.json',data)
}
console.table(cells.map(c=>({noise:c.noise,rho:c.rho,rate:c.mobility,balanced:c.balanced.mean.toFixed(2),se:c.balanced.se.toFixed(2),front:c.front.toFixed(2),lead:c.leadership.toFixed(2),low:c.upper.toFixed(2),stars:c.stars.toFixed(2),direct:c.direct.mean.toFixed(2)})))
console.log('Verified',runs.length+checks.length,'markets')
