import { expect, it } from 'vitest'
import { pearson } from './math'
it('distinguishes perfect, inverse, zero and undefined sample correlation', () => {
  expect(pearson([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 6 }])).toBe(1)
  expect(pearson([{ x: 1, y: 6 }, { x: 2, y: 4 }, { x: 3, y: 2 }])).toBe(-1)
  expect(pearson([{ x: -1, y: 1 }, { x: 0, y: -2 }, { x: 1, y: 1 }])).toBe(0)
  expect(pearson([{ x: 1, y: 1 }, { x: 1, y: 2 }])).toBeNull()
  expect(pearson([])).toBeNull()
})
