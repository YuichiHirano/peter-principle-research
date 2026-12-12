import { expect, it } from 'vitest'
import { createOrganization } from '../../simulation/initialize'
import { matchesEmployee } from './display'

it('matches a full human number exactly and still accepts IDs and roles', () => {
  const people = createOrganization().employees
  const results = (query: string) => people.filter(p => matchesEmployee(p, query))
  expect(results('Human-1')).toEqual([people[0]])
  expect(results('human-10')).toEqual([people[9]])
  expect(results('e011')).toEqual([people[10]])
  expect(results('管理職')).toHaveLength(10)
  expect(results('')).toHaveLength(111)
})
