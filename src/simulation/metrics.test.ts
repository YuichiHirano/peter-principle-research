import { expect, it } from 'vitest'
import { createSimulation, advanceMonth } from './month'
import { addExposure, emptyExposure, meetsLimit, summarize } from './metrics'
it('evaluates exposure based rates without changing the simulation', () => {
  const initial = createSimulation(); const state = advanceMonth(initial); const before = JSON.stringify(state)
  expect(summarize(initial).voluntaryRate).toBeNull()
  expect(summarize(state).personMonths).toBe(111)
  expect(summarize(state, addExposure(emptyExposure(), state.reports[0]!))).toEqual(summarize(state))
  expect(meetsLimit(10, '10')).toBe(true); expect(meetsLimit(11, '10')).toBe(false)
  expect(meetsLimit(null, '0')).toBeNull(); expect(meetsLimit(10, '')).toBeNull()
  expect(JSON.stringify(state)).toBe(before)
})
