import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { compareLimits, DEFAULT_SETUP, LIMIT, startMarket, stepMarket, sum } from '../../src/features/arena/game'

// Paired ten-year trajectories. Firms never change policy. Only the employee
// application strategy and preference specification differ across worlds.
const rows = []
for (const preference of ['individual','promotion','evaluation'] as const) {
  for (const search of ['ranked','first'] as const) {
    for (let seed=1; seed<=16; seed++) {
      const setup = {...DEFAULT_SETUP,seed,preference,search}
      let state = startMarket(setup)
      let hires = 0, fallback = 0, reversal = 0, expected = 0, updated = 0, promoted = 0
      // The first period shares the pre-match state across both strategies.
      const opening = { applicants:0, profitable:0, regret:0, affected:0 }
      let output=0
      const movers = new Set<string>()
      const promotedMovers = new Set<string>()
      for (let q=0;q<LIMIT;q++) {
        const result = stepMarket(state,setup,false)
        state = result.state
        output += sum(state.companies.map(c=>c.output))
        const {match,updatedGain} = result.frame
        if (q === 0) {
          for (const id of Object.keys(match.attempts)) {
            const options = compareLimits(result.frame.people,search,match,id)
            const chosen = options.find(o => o.current)!
            const best = options.reduce((a,b) => b.gain > a.gain ? b : a)
            opening.applicants++
            if (best.gain > chosen.gain + 1e-9) {
              opening.profitable++
              opening.regret += best.gain - chosen.gain
              opening.affected += best.others
            }
          }
        }
        for (const c of state.companies) {
          for (const e of c.promoted) {
            promoted++
            if (movers.has(e.id)) promotedMovers.add(e.id)
          }
        }
        for (const m of match.moves) {
          assert.ok(m.gain > 0)
          movers.add(m.id)
          hires++
          if (m.preference>1) fallback++
          if (updatedGain[m.id]! < -1e-9) reversal++
          expected += m.gain
          updated += updatedGain[m.id]!
        }
      }
      rows.push({ seed,preference,search,opening,hires,fallback,reversal,expected,updated,
        movers:movers.size,promotedMovers:promotedMovers.size,promoted,
        output })
    }
    console.log(preference,search,rows.length)
  }
}
writeFileSync('research/peter-arena-2026-12/search.json',JSON.stringify(rows,null,2)+'\n')
