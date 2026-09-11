import type { Employee, Role } from '../domain/organization'
import type { CandidateEvaluation, PerformanceObservation } from '../domain/simulation'
import { keyedNormal } from './random'
export const ASSESSMENT_COST = 1
export function assessAptitude(seed: string, month: number, employee: Employee, role: Role, error = 10): number {
  return Math.min(100, Math.max(0, employee.abilities[role] + error * keyedNormal(seed, 'aptitude-measurement', month, employee.id, role)))
}
/** Selection receives measured evidence, never an Employee or latent ability. */
export function rankCandidates(candidates: readonly CandidateEvaluation[]): CandidateEvaluation[] {
  return [...candidates].sort((a, b) => b.totalScore - a.totalScore || (a.employeeId < b.employeeId ? -1 : a.employeeId > b.employeeId ? 1 : 0))
}
export function observedCandidate(observation: PerformanceObservation, name: string): CandidateEvaluation {
  return { employeeId: observation.employeeId, name, role: observation.role, performance: observation.score, estimatedAptitude: null, estimatedGrowth: 50, growthSlope: null, growthObservationMonths: 1, totalScore: observation.score, observedMonths: 1 }
}
