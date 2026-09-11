import { expect, it } from 'vitest'
import { createOrganization } from './initialize'
import { updateWellbeing } from './wellbeing'
it('preferences persist independently of ability, and missed promotions reduce career satisfaction', () => {
  const employee = createOrganization().employees[11]!
  const baseline = updateWellbeing(employee, 60, 20, 1)
  const changedAbility = updateWellbeing({ ...employee, abilities: { contributor: 100, manager: 100, executive: 100 } }, 60, 20, 1)
  expect(changedAbility.satisfaction).toBe(baseline.satisfaction)
  expect(changedAbility.preferences).toEqual(employee.preferences)
  const missed = updateWellbeing({ ...employee, promotionMisses: 5 }, 60, 20, 1)
  expect(missed.satisfaction).toBeLessThan(baseline.satisfaction!)
  expect(missed.satisfactionFactors!.career).toBeLessThan(baseline.satisfactionFactors!.career)
  expect(updateWellbeing(employee, 60, 30, 1).satisfaction).toBeGreaterThan(baseline.satisfaction!)
})
