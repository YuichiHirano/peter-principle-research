import type { Employee } from '../domain/organization'
import type { Policy } from '../domain/policy'
import type { Compensation } from '../domain/simulation'
import { BASE_SALARY } from './wellbeing'
export function compensate(employee: Employee, score: number | undefined, policy: Policy): Compensation {
  const basePay = BASE_SALARY[employee.role] * (policy.salaryMultiplier ?? 1)
  const performancePay = BASE_SALARY[employee.role] * (policy.performanceBonus ?? 0) * (score ?? 0) / 100
  return { employeeId: employee.id, basePay, performancePay, totalPay: basePay + performancePay }
}
