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

export interface Compensation { readonly employeeId: string; readonly basePay: number; readonly performancePay: number; readonly specialistPay: number; readonly totalPay: number }

export interface TimeAllocation {
  readonly employeeId: string
  readonly work: number
  readonly training: number
  readonly learning: number
  readonly gaming: number
  readonly trainingRole: Role
  readonly trainingCost: number
}

export interface MarketOffer { readonly employeeId: string; readonly month: number; readonly role: Role; readonly marketScore: number; readonly pay: number }
export interface OfferDecision extends MarketOffer { readonly outsideSatisfaction: number; readonly currentSatisfaction: number; readonly switchingCost: number; readonly advantage: number; readonly accepted: boolean }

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
  | { readonly kind: 'departure'; readonly employee: Employee; readonly positionId: string; readonly reason: 'natural' | 'voluntary'; readonly offer?: OfferDecision }
  | { readonly kind: 'promotion'; readonly employee: Employee; readonly fromRole: Role; readonly fromTeamId: string | null; readonly fromPositionId: string; readonly positionId: string; readonly observedScore: number; readonly candidateCount: number; readonly rule: PromotionRule; readonly candidates: readonly CandidateEvaluation[]; readonly evaluationWindow: number; readonly policy: Policy }
  | { readonly kind: 'specialist'; readonly employee: Employee; readonly observedScore: number; readonly threshold: number; readonly premium: number }
  | { readonly kind: 'hire'; readonly employee: Employee; readonly positionId: string; readonly cost: number }
  | { readonly kind: 'vacancy'; readonly positionId: string; readonly role: Role; readonly teamId: string | null; readonly arrivalMonth: number | null }
)

export interface Financials {
  readonly grossOutput: number
  readonly payroll: number
  readonly bonusPay: number
  readonly specialistPay: number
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
  readonly voluntaryDepartures: number
  readonly naturalDepartures: number
  readonly highAbilityDepartures: number
  readonly highAbilityPersonMonths: number
  readonly offers: readonly OfferDecision[]
  readonly employees: readonly Employee[]
  readonly allocations: readonly TimeAllocation[]
  readonly compensation: readonly Compensation[]
  readonly observations: readonly PerformanceObservation[]
  readonly events: readonly SimulationEvent[]
}

export interface SimulationState {
  readonly policyTimeline: readonly { month: number; policy: Policy }[]
  readonly month: number
  readonly organization: Organization
  readonly policy: Policy
  readonly initialOrganization: Organization
  readonly pendingHires: readonly PendingHire[]
  readonly departures: readonly { employee: Employee; month: number; reason: 'natural' | 'voluntary'; offer?: OfferDecision }[]
  readonly reports: readonly MonthlyReport[]
  readonly totals: Financials
}

export interface ExternalDeparture {
  readonly kind: 'natural-departure' | 'voluntary-departure'
  readonly offer?: OfferDecision
  readonly employeeId: string
}
