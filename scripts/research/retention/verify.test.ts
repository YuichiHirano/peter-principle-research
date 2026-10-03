import test from 'node:test'
import assert from 'node:assert/strict'
import { design, initialize, step, trajectory } from './engine'
import { matchTransfers } from './market'
import { matchTransfers as originalMatch } from '../../../src/simulation/market'
import { resolveMonth, generateExternalDepartures } from '../../../src/simulation/month'

test('62 fixed cells, paired baseline for every environment', () => {
  const cells = design()
  assert.equal(cells.length, 62)
  assert.equal(new Set(cells.map((c) => c.id)).size, cells.length)
  for (const c of cells) assert.ok(cells.some((b) => b.environment === c.environment && b.weight === 1))
})
test('linked hiring reproduces the application matcher exactly', () => {
  const c = design().find((c) => c.family === 'linked-hiring' && c.rho === 0 && c.weight === 0)!
  let states = initialize(c, 7)
  for (let month = 0; month < 24; month++) {
    const resolved = states.map((s) => resolveMonth(s, generateExternalDepartures(s)))
    assert.deepEqual(matchTransfers(resolved, 'linked'), originalMatch(resolved))
    states = matchTransfers(resolved, 'linked').map((s) => ({ ...s, reports: s.reports.slice(-12), departures: [] }))
  }
})
test('abilities fixed, same-role transfers conserved and ledger exact for both hiring rules', () => {
  for (const hiring of ['current', 'linked'] as const) {
    const c = { ...design().find((c) => c.rho === 0 && c.mobility === 1 && c.weight === 0)!, hiring }
    let states = initialize(c, 11), transfers = 0
    const abilities = new Map(states.flatMap((s) => s.organization.employees.map((p) => [p.id, p.abilities] as const)))
    for (let m = 0; m < 36; m++) {
      const next = step(states, c); states = next.states
      for (const s of states) for (const p of s.organization.employees) {
        if (abilities.has(p.id)) assert.deepEqual(p.abilities, abilities.get(p.id))
        else abilities.set(p.id, p.abilities)
      }
      for (const s of states) for (const e of s.reports.at(-1)!.events) if (e.kind === 'transfer') {
        transfers++
        const exit = states.flatMap((x) => x.reports.at(-1)!.events).find((x) => x.kind === 'departure' && x.reason === 'voluntary' && x.employee.id === e.employee.id)
        assert.ok(exit && exit.kind === 'departure')
        assert.equal(exit.employee.role, e.employee.role)
      }
      states = states.map((s) => ({ ...s, reports: s.reports.slice(-12), departures: [] }))
    }
    assert.ok(transfers > 0)
  }
})
test('rho=1 and exact observations eliminate differences between pure promotion rules', () => {
  const c = design().find((c) => c.rho === 1 && c.mobility === .2 && c.weight === 0)!
  const strip = (rows: ReturnType<typeof trajectory>) => rows.map(({ condition, weight, ...r }) => r)
  assert.deepEqual(strip(trajectory(c, 3, 36)), strip(trajectory({ ...c, weight: 1 }, 3, 36)))
})
test('no-mobility control has no transfers and starts with independent firm populations', () => {
  const c = design()[0]!, states = initialize(c, 2)
  assert.notDeepEqual(states[0]!.organization.employees[0]!.abilities, states[1]!.organization.employees[0]!.abilities)
  for (const row of trajectory(c, 2, 24)) assert.equal(row.incomingN + row.outgoingN, 0)
})
