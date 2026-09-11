import type { Policy, PromotionRule } from './policy'
import type { Employee, Organization, Role } from './organization'

export interface Position {
  readonly id: string
  readonly role: Role
  readonly teamId: string | null
  readonly employeeId: string | null
}

export interface PendingHire {
  readonly positionId: string
  readonly requestedMonth: number
  readonly arrivalMonth: number
}

export interface PerformanceObservation {
  readonly employeeId: string
  readonly role: Role
  readonly score: number
  readonly output?: number
  readonly rawScore?: number
  readonly kpi?: number
}

export interface TimeAllocation {
  readonly employeeId: string
  readonly work: number
  readonly training: number
  readonly learning: number
  readonly gaming: number
  readonly trainingRole: Role
  readonly trainingCost: number
}

export interface CandidateEvaluation {
  readonly employeeId: string
  readonly name: string
  readonly role: Role
  readonly performance: number
  readonly estimatedAptitude: number | null
  readonly estimatedGrowth: number
  readonly growthSlope: number | null
  readonly growthObservationMonths: number
  readonly totalScore: number
  readonly observedMonths: number
}

interface EventBase { readonly id: string; readonly month: number }

export type SimulationEvent = EventBase & (
  | { readonly kind: 'departure'; readonly employee: Employee; readonly positionId: string }
  | { readonly kind: 'promotion'; readonly employee: Employee; readonly fromRole: Role; readonly fromTeamId: string | null; readonly fromPositionId: string; readonly positionId: string; readonly observedScore: number; readonly candidateCount: number; readonly rule: PromotionRule; readonly candidates: readonly CandidateEvaluation[]; readonly evaluationWindow: number; readonly policy: Policy }
  | { readonly kind: 'hire'; readonly employee: Employee; readonly positionId: string; readonly cost: number }
  | { readonly kind: 'vacancy'; readonly positionId: string; readonly role: Role; readonly teamId: string | null; readonly arrivalMonth: number | null }
)

export interface Financials {
  readonly grossOutput: number
  readonly payroll: number
  readonly hiringCost: number
  readonly assessmentCost: number
  readonly trainingCost: number
  readonly totalCost: number
  readonly netOutput: number
}

export interface MonthlyReport extends Financials {
  readonly month: number
  readonly headcountStart: number
  readonly headcountEnd: number
  readonly vacancyCount: number
  readonly mismatchRate: number
  readonly averageFit: number
  readonly averageKpi: number
  readonly averageSatisfaction: number
  readonly employees: readonly Employee[]
  readonly allocations: readonly TimeAllocation[]
  readonly observations: readonly PerformanceObservation[]
  readonly events: readonly SimulationEvent[]
}

export interface SimulationState {
  readonly month: number
  readonly organization: Organization
  readonly policy: Policy
  readonly initialOrganization: Organization
  readonly pendingHires: readonly PendingHire[]
  readonly departures: readonly { employee: Employee; month: number }[]
  readonly reports: readonly MonthlyReport[]
  readonly totals: Financials
}

export interface ExternalDeparture {
  readonly kind: 'natural-departure'
  readonly employeeId: string
}
