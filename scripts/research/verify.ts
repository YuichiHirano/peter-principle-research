import assert from 'node:assert/strict'
import { makeDesign, MASTER_SEED } from './design'
import { trajectory } from './trajectory'
import { pairSeed, runPair } from '../../src/simulation/batch'
const design = makeDesign()
assert.equal(new Set(design.map((e) => e.id)).size, design.length)
for (const family of new Set(design.map((e) => e.family))) {
  const environment = design.find((e) => e.family === family)!
  for (const method of [environment.policies[0]!, environment.policies.at(-1)!]) {
    const compact = trajectory(environment, method, 0)
    assert.deepEqual(compact, trajectory(environment, method, 0, false), `${family}/${method.id}: full-history equivalence`)
    assert.equal(compact.length, 3)
    assert.equal(compact[0]!.seed, pairSeed(MASTER_SEED, 0))
    const app = runPair({ config: { ...environment.config, seed: MASTER_SEED }, policyA: method.policy, policyB: method.policy }, 0)
    for (const [key, value] of Object.entries(app.a)) assert.equal(compact.at(-1)![key as keyof typeof compact[0]], value, `${family}/${method.id}/${key}: application batch agreement`)
    assert.deepEqual(app.a, app.b)
  }
}
console.log(`Research harness verified: ${new Set(design.map((e) => e.family)).size * 2} full-history/batch comparisons across ${new Set(design.map((e) => e.family)).size} families; deterministic seed and same-policy agreement.`)
