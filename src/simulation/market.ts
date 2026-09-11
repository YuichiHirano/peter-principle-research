import type { Employee, Organization, Role } from '../domain/organization'
import type { MarketOffer, OfferDecision } from '../domain/simulation'
import { keyedNormal, keyedUniform } from './random'
import { BASE_SALARY } from './wellbeing'
export const HIGH_ABILITY_THRESHOLD = 100 / (1 + Math.exp(-0.8416212335729143))
const NEXT: Record<Role, Role> = { contributor: 'manager', manager: 'executive', executive: 'executive' }
const RANK = { contributor: 0, manager: 1, executive: 2 }
const clamp = (value: number) => Math.min(100, Math.max(0, value))
export function marketOffers(organization: Organization, month: number): MarketOffer[] {
  const config = organization.config
  return organization.employees.filter((person) => keyedUniform(config.seed, 'market-opportunity', month, person.id) < (config.offerRate ?? 0)).map((person) => {
    const role = keyedUniform(config.seed, 'market-role', month, person.id) < .15 ? NEXT[person.role] : person.role
    const marketScore = clamp(person.abilities[role] + (config.marketNoise ?? 10) * keyedNormal(config.seed, 'market-measurement', month, person.id, role))
    return { employeeId: person.id, month, role, marketScore, pay: BASE_SALARY[role] * (config.marketPay ?? 1.2) * (.7 + .6 * marketScore / 100) }
  })
}
export function decideOffer(employee: Employee, offer: MarketOffer, switchingCost: number): OfferDecision {
  const preferences = employee.preferences ?? { promotion: 1/3, pay: 1/3, specialty: 1/3 }
  const expectedPay = employee.satisfactionFactors?.expectedPay ?? BASE_SALARY[employee.role]
  const pay = clamp(60 + 60 * (offer.pay / expectedPay - 1))
  const career = RANK[offer.role] > RANK[employee.role] ? 95 : 70
  const specialty = offer.role === 'contributor' ? 75 : 45
  const outsideSatisfaction = .75 * (preferences.pay * pay + preferences.promotion * career + preferences.specialty * specialty) + .25 * offer.marketScore
  const currentSatisfaction = employee.satisfaction ?? 65
  const advantage = outsideSatisfaction - switchingCost - currentSatisfaction
  return { ...offer, outsideSatisfaction, currentSatisfaction, switchingCost, advantage, accepted: advantage > 5 }
}
