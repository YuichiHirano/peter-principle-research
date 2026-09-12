import type { Employee, OrganizationConfig } from '../domain/organization'
import { keyedUniform } from './random'
export const BASE_SALARY = { contributor: 20, manager: 35, executive: 60 } as const
const clamp = (value: number) => Math.max(0, Math.min(100, value))
export function createPreferences(config: OrganizationConfig, employeeId: string) {
  const raw = { promotion: Math.max(.01, config.promotionPreference ?? .5) * (.25 + keyedUniform(config.seed, 'preference-promotion', employeeId)), pay: Math.max(.01, config.payPreference ?? .5) * (.25 + keyedUniform(config.seed, 'preference-pay', employeeId)), specialty: Math.max(.01, config.specialtyPreference ?? .5) * (.25 + keyedUniform(config.seed, 'preference-specialty', employeeId)) }
  const sum = raw.promotion + raw.pay + raw.specialty
  return { promotion: raw.promotion / sum, pay: raw.pay / sum, specialty: raw.specialty / sum }
}
/** Wellbeing uses employee preferences, pay, and observed feedback; not latent abilities. */
export function updateWellbeing(employee: Employee, observedScore: number | undefined, pay: number, month: number): Employee {
  const preferences = employee.preferences ?? { promotion: 1 / 3, pay: 1 / 3, specialty: 1 / 3 }
  const expectedPay = BASE_SALARY[employee.role] * (1 + .25 * preferences.pay)
  const payScore = clamp(60 + 60 * (pay / expectedPay - 1))
  const career = employee.role === 'executive' ? 100 : clamp(70 - 6 * (employee.promotionMisses ?? 0) + (employee.lastPromotionMonth && month - employee.lastPromotionMonth <= 6 ? 15 : 0))
  const feedback = observedScore ?? 50
  const specialty = clamp((employee.role === 'contributor' ? employee.specialist ? 95 : 75 : 45) + .25 * (feedback - 50))
  const target = .75 * (preferences.pay * payScore + preferences.promotion * career + preferences.specialty * specialty) + .25 * feedback
  const satisfaction = .7 * (employee.satisfaction ?? 65) + .3 * target
  return { ...employee, satisfaction, satisfactionFactors: { pay: payScore, career, work: feedback, specialty, expectedPay, actualPay: pay, missedPromotions: employee.promotionMisses ?? 0 } }
}
