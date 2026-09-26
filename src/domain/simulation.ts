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

export interface CareerProspect { companyId: string; companyName: string; score: number; outlook: number; candidateCount: number; rank: number; vacancies: number }
export interface TransferDecision { employeeId: string; month: number; fromCompany: string; toCompany: string; fromName: string; toName: string; currentOutlook: number; targetOutlook: number; advantage: number; accepted: boolean }

export interface CandidateEvaluation {
  readonly employeeId: string
  readonly name: string
  readonly role: Role
  readonly performance: number
  readonly estimatedAptitude: number | null
  readonly totalScore: number
  readonly observedMonths: number
}

interface EventBase { readonly id: string; readonly month: number }

export type SimulationEvent = EventBase & (
  | { readonly kind: 'departure'; readonly employee: Employee; readonly positionId: string; readonly reason: 'natural' | 'voluntary'; readonly offer?: TransferDecision }
  | { readonly kind: 'promotion'; readonly employee: Employee; readonly fromRole: Role; readonly fromTeamId: string | null; readonly fromPositionId: string; readonly positionId: string; readonly observedScore: number; readonly candidateCount: number; readonly rule: PromotionRule; readonly candidates: readonly CandidateEvaluation[]; readonly evaluationWindow: number; readonly policy: Policy }
  | { readonly kind: 'hire'; readonly employee: Employee; readonly positionId: string }
  | { readonly kind: 'transfer'; readonly employee: Employee; readonly positionId: string; readonly offer: TransferDecision }
  | { readonly kind: 'vacancy'; readonly positionId: string; readonly role: Role; readonly teamId: string | null; readonly arrivalMonth: number | null }
)

export interface Financials { readonly grossOutput: number }

export interface MonthlyReport extends Financials {
  readonly month: number
  readonly headcountStart: number
  readonly headcountEnd: number
  readonly vacancyCount: number
  readonly mismatchRate: number
  readonly averageFit: number
  readonly averageKpi: number
  readonly incomingTransfers: number
  readonly voluntaryDepartures: number
  readonly naturalDepartures: number
  readonly highAbilityDepartures: number
  readonly highAbilityPersonMonths: number
  readonly offers: readonly TransferDecision[]
  readonly employees: readonly Employee[]
  readonly observations: readonly PerformanceObservation[]
  readonly events: readonly SimulationEvent[]
}

export interface CompanyTrend { month: number; output: number; monthlyOutput: number; outputIndex: number; fit: number | null; headcount: number; turnover: number | null; incoming: number; outgoing: number }
export interface MarketCompany { id: string; simulation: SimulationState; history: readonly CompanyTrend[] }
export interface SimulationState {
  readonly companyId: string
  readonly rivals?: readonly MarketCompany[]
  readonly policyTimeline: readonly { month: number; policy: Policy }[]
  readonly month: number
  readonly organization: Organization
  readonly policy: Policy
  readonly initialOrganization: Organization
  readonly pendingHires: readonly PendingHire[]
  readonly departures: readonly { employee: Employee; month: number; reason: 'natural' | 'voluntary'; offer?: TransferDecision }[]
  readonly reports: readonly MonthlyReport[]
  readonly totals: Financials
}

export interface ExternalDeparture {
  readonly kind: 'natural-departure' | 'voluntary-departure'
  readonly offer?: TransferDecision
  readonly employeeId: string
}
