import { expect, it } from 'vitest'
import { createSimulation } from '../simulation/month'
import { snapshotFile, importFile } from './files'
import { conditions, validateConditions } from './share'
it('rejects older models rather than reinterpreting salary and growth experiments', () => {
  const state = createSimulation()
  for (const version of ['1.0.0', '1.1.0']) {
    expect(() => importFile(JSON.stringify({ ...snapshotFile('old', state, state), schemaVersion: 1, modelVersion: version }))).toThrow('バージョン')
    expect(() => validateConditions({ ...conditions({ config: state.organization.config, policyA: state.policy, policyB: state.policy }), schemaVersion: 1, modelVersion: version })).toThrow('バージョン')
  }
})
