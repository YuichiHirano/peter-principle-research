import test from 'node:test'
import assert from 'node:assert/strict'
import { design, initialize, trajectory } from './engine'
import { createSimulation, advanceTurn } from '../../../src/simulation/turn'
import { initialPoint } from '../../../src/simulation/market'

test('fixed 72-cell design with common baselines and annual probability conversion', () => {
  const cells = design(); assert.equal(cells.length, 72)
  for (const c of cells) {
    assert.ok(cells.some((b) => b.environment === c.environment && b.weight === 1))
    assert.ok(Math.abs((1-c.mobility)**4-(1-c.monthlyMobility)**12)<1e-12)
  }
})
test('research trajectories reproduce the actual application turn engine', () => {
  const c = design().find((c) => c.family === 'quarter-retirement' && c.rho === .5 && c.monthlyMobility === .05 && c.weight === 0)!
  const companies=initialize(c, 17)
  let own={...companies[0]!, rivals:companies.slice(1).map((s)=>({ id:s.companyId, simulation:s, history:[initialPoint(s)] }))}
  for(let i=0;i<12;i++) own=advanceTurn(own) as typeof own
  const row=trajectory(c,17,12).find((r)=>r.company==='own')!
  assert.equal(row.output,own.totals.grossOutput)
  assert.equal(row.headcount,own.organization.employees.length)
  assert.equal(row.retiredN,own.reports.reduce((s,r)=>s+r.retirements,0))
})
test('retirement counterfactuals share initial people and rho=1 removes policy differences', () => {
  const c=design().find((c)=>c.family==='quarter-retirement' && c.rho===1 && c.monthlyMobility===.05 && c.weight===0)!
  const off=design().find((d)=>d.family==='quarter-no-retirement' && d.rho===c.rho && d.monthlyMobility===c.monthlyMobility && d.weight===c.weight)!
  assert.deepEqual(initialize(c,3).map((s)=>s.organization.employees),initialize(off,3).map((s)=>s.organization.employees))
  const fields=(rows: ReturnType<typeof trajectory>)=>rows.map(({condition,weight,...r})=>r)
  assert.deepEqual(fields(trajectory(c,3,12)),fields(trajectory({...c,weight:1},3,12)))
  // Creating an application state from the frozen organization preserves its age data.
  const first=initialize(c,3)[0]!
  assert.deepEqual(createSimulation(first.organization,first.policy,'own',false).organization,first.organization)
})
