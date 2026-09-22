import { expect, it } from 'vitest'
import { advanceMonth, createSimulation } from './month'
import { createOrganization } from './initialize'
import { advanceRival, companyHistory, createIndustry, industrySeries, rankIndustry, RIVAL_STRATEGIES } from './industry'
it('simulates real strategies in sync and reconstructs the same rivals after resume', () => {
  const config = { seed: 'industry-proof', correlation: .4, growthEnabled: true, offerRate: .05 }
  let rivals = createIndustry(config)
  let own = createSimulation(createOrganization(config))
  for (let i = 0; i < 36; i++) { rivals = rivals.map(advanceRival); own = advanceMonth(own) }
  expect(rivals).toEqual(createIndustry(config, 36))
  expect(rivals[0]!.simulation.totals).toEqual(own.totals)
  expect(rivals[0]!.history).toEqual(companyHistory(own))
  expect(rivals.every((r) => r.simulation.reports.length === 12 && r.history.length === 37)).toBe(true)
  expect(new Set(rivals.map((r) => r.simulation.totals.netOutput)).size).toBeGreaterThan(2)
  const full = RIVAL_STRATEGIES.map((s) => { let state = createSimulation(createOrganization(config), s.policy); for (let i = 0; i < 36; i++) state = advanceMonth(state); return state })
  full.forEach((s, i) => expect(companyHistory(s)).toEqual(rivals[i]!.history))
  const initial = industrySeries(createSimulation(), createIndustry(createOrganization().config))
  expect(rankIndustry(initial, 'net', 0).map((r) => r.rank)).toEqual(Array(1 + RIVAL_STRATEGIES.length).fill(1))
}, 15000)
