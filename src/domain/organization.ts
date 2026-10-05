export const MODEL_VERSION = '3.0.0'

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
  readonly highAbility?: boolean
  readonly abilities: Readonly<Record<Role, number>>
  /** Birth date on the simulation's quarter clock; negative before the initial state. */
  readonly birthTurn: number
  readonly entryType: 'initial' | 'graduate'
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
  readonly duration?: 12 | 40 | 80
  readonly workLuck?: number
  readonly performanceNoise?: number
  readonly mobilityRate?: number
  readonly mobilityThreshold?: number
  readonly mobilityBasis?: 'rank' | 'score'
  readonly aptitudeNoise?: number
  readonly entryAge?: number
  readonly retirementAge?: number
  readonly retirementEnabled?: boolean
  readonly annualExitRate?: number
  readonly hiringCycle?: 'quarterly' | 'annual'
  readonly transferHiring?: 'current' | 'linked'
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
  duration: 40,
  mobilityRate: 0.15,
  mobilityThreshold: 5,
  aptitudeNoise: 0,
  entryAge: 22,
  retirementAge: 65,
  retirementEnabled: true,
  annualExitRate: 0.06,
  hiringCycle: 'quarterly',
  transferHiring: 'current',
}

export const TURNS_PER_YEAR = 4
export const MONTHS_PER_TURN = 3
export const ageAt = (person: Employee, turn: number) => (turn - person.birthTurn) / TURNS_PER_YEAR
export const turnLabel = (turn: number) => turn === 0 ? '開始前' : `${Math.floor((turn - 1) / 4) + 1}年目 Q${(turn - 1) % 4 + 1}`
export function nextHiringTurn(turn: number, config: OrganizationConfig): number {
  const next = turn + 1
  return config.hiringCycle === 'annual' ? next + (1 - next % 4 + 4) % 4 : next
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
