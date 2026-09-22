export const MODEL_VERSION = '1.1.0'

export const ROLES = ['contributor', 'manager', 'executive'] as const
export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  contributor: '実務担当',
  manager: '管理職',
  executive: '経営職',
}

export interface Employee {
  readonly id: string
  readonly name: string
  readonly role: Role
  readonly teamId: string | null
  readonly specialist?: boolean
  readonly highAbility?: boolean
  readonly learningFactor?: number
  readonly preferences?: Readonly<{ promotion: number; pay: number; specialty: number }>
  readonly satisfaction?: number
  readonly promotionMisses?: number
  readonly lastPromotionMonth?: number
  readonly satisfactionFactors?: Readonly<{ pay: number; career: number; work: number; specialty: number; expectedPay: number; actualPay: number; missedPromotions: number }>
  readonly abilities: Readonly<Record<Role, number>>
}

export interface Team {
  readonly id: string
  readonly name: string
  readonly managerId: string | null
  readonly memberIds: readonly (string | null)[]
}

export interface OrganizationConfig {
  readonly scenarioId?: string
  readonly scenarioVersion?: number
  readonly seed: string
  readonly correlation: number
  readonly duration?: 36 | 120 | 240
  readonly workLuck?: number
  readonly performanceNoise?: number
  readonly aptitudeNoise?: number
  readonly growthEnabled?: boolean
  readonly learningRate?: number
  readonly learningVariation?: number
  readonly behaviorResponse?: number
  readonly developmentAlignment?: number
  readonly promotionPreference?: number
  readonly payPreference?: number
  readonly specialtyPreference?: number
  readonly offerRate?: number
  readonly marketPay?: number
  readonly switchingCost?: number
  readonly marketNoise?: number
}

export interface Organization {
  readonly modelVersion: string
  readonly config: OrganizationConfig
  readonly employees: readonly Employee[]
  readonly teams: readonly Team[]
}

export const DEFAULT_CONFIG: OrganizationConfig = {
  seed: 'peter-001',
  correlation: 0.5,
}

export type FitBand = 'high' | 'medium' | 'low'

export function getFitBand(score: number): FitBand {
  // Classify on the displayed integer so a visible 40 is never labelled "low".
  const displayedScore = Math.round(score)
  if (displayedScore >= 70) return 'high'
  if (displayedScore >= 40) return 'medium'
  return 'low'
}

export const FIT_LABELS: Record<FitBand, string> = {
  high: '高い',
  medium: '中程度',
  low: '低い',
}

export function getCurrentFit(employee: Employee): number {
  return employee.abilities[employee.role]
}
