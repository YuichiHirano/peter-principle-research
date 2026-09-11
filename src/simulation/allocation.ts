import type { Organization, Role } from '../domain/organization'
import { learningRewardShare, type Policy } from '../domain/policy'
import type { MonthlyReport, TimeAllocation } from '../domain/simulation'
const NEXT_ROLE: Record<Role, Role> = { contributor: 'manager', manager: 'executive', executive: 'executive' }
export function allocateTime(organization: Organization, policy: Policy, reports: readonly MonthlyReport[] = []): TimeAllocation[] {
  const candidates = new Set<string>()
  for (const role of ['contributor', 'manager'] as const) {
    const observed = (reports.at(-1)?.observations ?? []).filter((item) => item.role === role && organization.employees.some((person) => person.id === item.employeeId && person.role === role)).slice().sort((a, b) => b.score - a.score || (a.employeeId < b.employeeId ? -1 : 1))
    for (const item of observed.slice(0, Math.ceil(observed.length * .2))) candidates.add(item.employeeId)
  }
  return organization.employees.map((person) => {
    const training = policy.trainingTarget === 'candidates' && !candidates.has(person.id) ? 0 : policy.trainingTime ?? 0
    const adaptive = (1 - training) * .4 * (organization.config.behaviorResponse ?? 0) * learningRewardShare(policy)
    const learning = adaptive * (organization.config.developmentAlignment ?? 1)
    const gaming = adaptive - learning
    return { employeeId: person.id, work: 1 - training - adaptive, training, learning, gaming, trainingRole: policy.trainingDirection === 'next' ? NEXT_ROLE[person.role] : person.role, trainingCost: training * 10 }
  })
}
