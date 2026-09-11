import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG, getFitBand } from '../domain/organization'
import { createOrganization, generateLatentAbilities } from './initialize'
import { keyedUniform } from './random'

function correlation(a: number[], b: number[]): number {
  const meanA = a.reduce((sum, value) => sum + value, 0) / a.length
  const meanB = b.reduce((sum, value) => sum + value, 0) / b.length
  let covariance = 0
  let varianceA = 0
  let varianceB = 0
  for (let index = 0; index < a.length; index += 1) {
    const x = a[index]! - meanA
    const y = b[index]! - meanB
    covariance += x * y
    varianceA += x * x
    varianceB += y * y
  }
  return covariance / Math.sqrt(varianceA * varianceB)
}

describe('initial organization', () => {
  it('has 111 unique employees in 3 complete, consistent levels', () => {
    const organization = createOrganization()
    expect(organization.employees).toHaveLength(111)
    expect(new Set(organization.employees.map((employee) => employee.id)).size).toBe(111)
    expect(organization.employees.filter((employee) => employee.role === 'executive')).toHaveLength(1)
    expect(organization.employees.filter((employee) => employee.role === 'manager')).toHaveLength(10)
    expect(organization.employees.filter((employee) => employee.role === 'contributor')).toHaveLength(100)

    const memberIds = organization.teams.flatMap((team) => team.memberIds)
    expect(new Set(memberIds).size).toBe(100)
    for (const team of organization.teams) {
      expect(team.memberIds).toHaveLength(10)
      const manager = organization.employees.find((employee) => employee.id === team.managerId)!
      expect(manager.role).toBe('manager')
      expect(manager.teamId).toBe(team.id)
      for (const id of team.memberIds) {
        const employee = organization.employees.find((person) => person.id === id)!
        expect(employee.role).toBe('contributor')
        expect(employee.teamId).toBe(team.id)
      }
    }
  })

  it('reproduces the same organization independent of other random calls', () => {
    const first = createOrganization()
    for (let index = 0; index < 100; index += 1) keyedUniform('other-world', 'promotion', index)
    expect(createOrganization()).toEqual(first)
    expect(keyedUniform('seed', 'ab', 'c')).not.toBe(keyedUniform('seed', 'a', 'bc'))
  })

  it('changes abilities and learning traits, but not the initial placement, for a different seed', () => {
    const a = createOrganization()
    const b = createOrganization({ ...DEFAULT_CONFIG, seed: 'other-world' })
    expect(b.employees.map(({ id, name, role, teamId }) => ({ id, name, role, teamId })))
      .toEqual(a.employees.map(({ id, name, role, teamId }) => ({ id, name, role, teamId })))
    expect(b.employees.map((employee) => employee.abilities))
      .not.toEqual(a.employees.map((employee) => employee.abilities))
  })

  it('stores bounded, finite abilities for every role', () => {
    for (const employee of createOrganization().employees) {
      for (const score of Object.values(employee.abilities)) {
        expect(Number.isFinite(score)).toBe(true)
        expect(score).toBeGreaterThan(0)
        expect(score).toBeLessThan(100)
      }
    }
  })

  it('keeps all three latent abilities identical at correlation 1', () => {
    for (const employee of createOrganization({ ...DEFAULT_CONFIG, correlation: 1 }).employees) {
      expect(employee.abilities.contributor).toBe(employee.abilities.manager)
      expect(employee.abilities.manager).toBe(employee.abilities.executive)
    }
  })

  it.each([0, 0.5, 0.9])('matches latent population correlation %s in a large fixed sample', (rho) => {
    const sample = Array.from({ length: 20_000 }, (_, index) => generateLatentAbilities('correlation-test', `E${index}`, rho))
    const contributors = sample.map((person) => person.contributor)
    const managers = sample.map((person) => person.manager)
    const executives = sample.map((person) => person.executive)
    expect(Math.abs(correlation(contributors, managers) - rho)).toBeLessThan(0.025)
    expect(Math.abs(correlation(managers, executives) - rho)).toBeLessThan(0.025)
    expect(Math.abs(correlation(contributors, executives) - rho ** 2)).toBeLessThan(0.025)
  })

  it('rejects invalid configuration', () => {
    for (const value of [-1, 1.1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => createOrganization({ ...DEFAULT_CONFIG, correlation: value })).toThrow(RangeError)
    }
    expect(() => createOrganization({ ...DEFAULT_CONFIG, seed: '' })).toThrow(RangeError)
  })

  it('keeps labels consistent with the displayed integer at category boundaries', () => {
    expect(getFitBand(39.4)).toBe('low')
    expect(getFitBand(39.6)).toBe('medium')
    expect(getFitBand(69.4)).toBe('medium')
    expect(getFitBand(69.6)).toBe('high')
  })
})
