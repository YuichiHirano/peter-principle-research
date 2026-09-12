import { expect, it } from 'vitest'
import { conditions, readShareHash, shareUrl } from './share'
import { advanceMonth, createSimulation } from '../simulation/month'
import { createOrganization } from '../simulation/initialize'
it('recreates initial conditions from a standalone URL without storage', () => {
  const value = conditions({ config: { seed: '日本語 # & / 実験', correlation: .3, duration: 36 }, policyA: { promotion: 'aptitude' }, policyB: { promotion: 'random' } })
  const url = shareUrl('https://example.com/peter/', value), decoded = readShareHash(new URL(url).hash)!
  expect(decoded).toEqual(value)
  expect(advanceMonth(createSimulation(createOrganization(decoded.config), decoded.policyA))).toEqual(advanceMonth(createSimulation(createOrganization(value.config), value.policyA)))
  expect(readShareHash('#workspace')).toBeNull()
  expect(() => readShareHash('#experiment=%xx')).toThrow('文字形式')
  expect(() => readShareHash('#experiment=' + 'x'.repeat(8001))).toThrow('長すぎ')
  expect(() => shareUrl('https://example.com/' + 'x'.repeat(8000), value)).toThrow('8000')
  expect(() => readShareHash('#experiment=' + encodeURIComponent(JSON.stringify({ ...value, schemaVersion: 999 })))).toThrow('バージョン')
})
