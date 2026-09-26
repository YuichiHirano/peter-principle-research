import { expect, it } from 'vitest'
import { branchCompany } from './branch'
import { advanceMonth, createSimulation } from './month'
it('copies all past state, preserving pending hires and equal future when policies match', () => {
  let source = createSimulation()
  for (let i = 0; i < 7; i++) source = advanceMonth(source)
  const before = JSON.stringify(source)
  const same = branchCompany(source, source.policy)
  expect(same.a).toEqual(same.b)
  expect(same.a).not.toBe(same.b)
  expect(same.a.organization).not.toBe(source.organization)
  expect(advanceMonth(same.a)).toEqual(advanceMonth(same.b))
  const changed = branchCompany(source, { promotion: 'aptitude' })
  expect(changed.b.reports).toEqual(source.reports)
  expect(changed.b.pendingHires).toEqual(source.pendingHires)
  expect(changed.b.totals).toEqual(source.totals)
  expect(changed.b.policy.promotion).toBe('aptitude')
  expect(changed.b.rivals).toEqual(source.rivals)
  expect(JSON.stringify(source)).toBe(before)
})
