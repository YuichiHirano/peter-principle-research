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
  readonly requestedTurn: number
  readonly arrivalTurn: number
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
export interface TransferDecision { employeeId: string; turn: number; fromCompany: string; toCompany: string; fromName: string; toName: string; currentOutlook: number; targetOutlook: number; advantage: number; accepted: boolean }

export interface CandidateEvaluation {
  readonly employeeId: string
  readonly name: string
  readonly role: Role
  readonly performance: number
  readonly estimatedAptitude: number | null
  readonly totalScore: number
  readonly observedTurns: number
}

interface EventBase { readonly id: string; readonly turn: number }

export type SimulationEvent = EventBase & (
  | { readonly kind: 'departure'; readonly employee: Employee; readonly positionId: string; readonly reason: 'natural' | 'voluntary' | 'retirement'; readonly offer?: TransferDecision }
  | { readonly kind: 'promotion'; readonly employee: Employee; readonly fromRole: Role; readonly fromTeamId: string | null; readonly fromPositionId: string; readonly positionId: string; readonly observedScore: number; readonly candidateCount: number; readonly rule: PromotionRule; readonly candidates: readonly CandidateEvaluation[]; readonly evaluationWindow: number; readonly policy: Policy }
  | { readonly kind: 'hire'; readonly employee: Employee; readonly positionId: string }
  | { readonly kind: 'transfer'; readonly employee: Employee; readonly positionId: string; readonly offer: TransferDecision }
  | { readonly kind: 'vacancy'; readonly positionId: string; readonly role: Role; readonly teamId: string | null; readonly arrivalTurn: number | null }
)

export interface Financials { readonly grossOutput: number }

export interface TurnReport extends Financials {
  readonly turn: number
  readonly headcountStart: number
  readonly headcountEnd: number
  readonly vacancyCount: number
  readonly mismatchRate: number
  readonly averageFit: number
  readonly averageKpi: number
  readonly incomingTransfers: number
  readonly voluntaryDepartures: number
  readonly naturalDepartures: number
  readonly retirements: number
  readonly graduateHires: number
  readonly highAbilityDepartures: number
  readonly highAbilityPersonTurns: number
  readonly offers: readonly TransferDecision[]
  readonly employees: readonly Employee[]
  readonly observations: readonly PerformanceObservation[]
  readonly events: readonly SimulationEvent[]
}

export interface CompanyTrend { turn: number; output: number; quarterlyOutput: number; outputIndex: number; fit: number | null; headcount: number; turnover: number | null; incoming: number; outgoing: number }
export interface MarketCompany { id: string; simulation: SimulationState; history: readonly CompanyTrend[] }
export interface SimulationState {
  readonly companyId: string
  readonly rivals?: readonly MarketCompany[]
  readonly policyTimeline: readonly { turn: number; policy: Policy }[]
  readonly turn: number
  readonly organization: Organization
  readonly policy: Policy
  readonly initialOrganization: Organization
  readonly pendingHires: readonly PendingHire[]
  readonly departures: readonly { employee: Employee; turn: number; reason: 'natural' | 'voluntary' | 'retirement'; offer?: TransferDecision }[]
  readonly reports: readonly TurnReport[]
  readonly totals: Financials
}

export interface ExternalDeparture {
  readonly kind: 'natural-departure' | 'voluntary-departure' | 'retirement'
  readonly offer?: TransferDecision
  readonly employeeId: string
}
