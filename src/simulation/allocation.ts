import type { Organization } from '../domain/organization'
import { learningRewardShare, type Policy } from '../domain/policy'
import type { TimeAllocation } from '../domain/simulation'

export function allocateTime(organization: Organization, policy: Policy): TimeAllocation[] {
  const adaptive = .4 * (organization.config.behaviorResponse ?? 0) * learningRewardShare(policy)
  const learning = adaptive * (organization.config.developmentAlignment ?? 1)
  return organization.employees.map((person) => ({
    employeeId: person.id, work: 1 - adaptive, learning, gaming: adaptive - learning,
  }))
}
