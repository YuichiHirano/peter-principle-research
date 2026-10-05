import { expect, it } from 'vitest'
import { replayPair, runPair } from './batch'
import { advanceTurn, createSimulation } from './turn'
import { createOrganization } from './initialize'
import { summarize } from './metrics'
it('bounded batch history gives identical final results to full history with active mechanisms', () => {
  const experiment = { config: { seed: 'batch-proof', correlation: .4, duration: 12 as const, performanceNoise: 15, mobilityRate: 1 }, policyA: { promotion: 'mixed' as const, evaluationWindow: 12 as const }, policyB: { promotion: 'random' as const } }
  const pair = runPair(experiment, 0)
  expect(replayPair(experiment, pair).a.reports).toHaveLength(12)
  expect(() => replayPair(experiment, { ...pair, a: { ...pair.a, output: -1 } })).toThrow('一致')
  for (const [policy, summary] of [[experiment.policyA, pair.a], [experiment.policyB, pair.b]] as const) {
    let state = createSimulation(createOrganization({ ...experiment.config, seed: pair.seed }), policy)
    for (let i = 0; i < 12; i++) state = advanceTurn(state)
    expect(summarize(state)).toEqual(summary)
  }
  expect(runPair({ ...experiment, policyB: experiment.policyA }, 1).a).toEqual(runPair({ ...experiment, policyB: experiment.policyA }, 1).b)
})
