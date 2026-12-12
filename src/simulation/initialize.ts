import {
  DEFAULT_CONFIG,
  MODEL_VERSION,
  type Employee,
  type Organization,
  type OrganizationConfig,
  type Role,
} from '../domain/organization'
import { HIGH_ABILITY_THRESHOLD } from './constants'
import { keyedNormal, keyedUniform } from './random'
import { RIVAL_STRATEGIES } from './strategies'

const INITIAL_SEATS = 111
const companies = ['own', ...RIVAL_STRATEGIES.map(strategy => strategy.id)]

// Reserve a block per original employer and hiring quarter. The seat in
// that block is stable across replays and other employees' decisions.
export function employeeName(id: string, seat: number, arrivalTurn = 0): string {
  const origin = id.includes(':') ? id.split(':', 1)[0]! : 'own'
  const company = Math.max(0, companies.indexOf(origin))
  const block = arrivalTurn * companies.length + company
  return `human-${block * INITIAL_SEATS + seat + 1}`
}

export function generateLatentAbilities(
  seed: string,
  employeeId: string,
  correlation: number,
): Record<Role, number> {
  if (!Number.isFinite(correlation) || correlation < 0 || correlation > 1) {
    throw new RangeError('能力の共通性は0〜1の有限値で指定してください。')
  }
  const independentWeight = Math.sqrt(1 - correlation ** 2)
  const contributor = keyedNormal(seed, 'initial-ability', employeeId, 'contributor')
  const manager = correlation * contributor + independentWeight * keyedNormal(seed, 'initial-ability', employeeId, 'manager')
  const executive = correlation * manager + independentWeight * keyedNormal(seed, 'initial-ability', employeeId, 'executive')
  return { contributor, manager, executive }
}

/** A bounded display scale, not a calibrated measure of real-world performance. */
export function toAbilityScore(latent: number): number {
  return 100 / (1 + Math.exp(-latent))
}

function employeeId(index: number): string {
  return `E${String(index + 1).padStart(3, '0')}`
}

export function createEmployee(
  config: OrganizationConfig,
  id: string,
  seat: number,
  role: Role,
  teamId: string | null,
  arrivalTurn?: number,
): Employee {
  const latent = generateLatentAbilities(config.seed, id, config.correlation)
  const entryAge = config.entryAge ?? 22, retirementAge = config.retirementAge ?? 65
  const initialAgeTurns = entryAge * 4 + Math.floor(keyedUniform(config.seed, 'initial-age', id) * (retirementAge - entryAge) * 4)
  return {
    id,
    name: employeeName(id, seat, arrivalTurn),
    role,
    teamId,
    birthTurn: arrivalTurn === undefined ? -initialAgeTurns : arrivalTurn - entryAge * 4,
    entryType: arrivalTurn === undefined ? 'initial' : 'graduate',
    highAbility: toAbilityScore(latent.contributor) >= HIGH_ABILITY_THRESHOLD,
    abilities: {
      contributor: toAbilityScore(latent.contributor),
      manager: toAbilityScore(latent.manager),
      executive: toAbilityScore(latent.executive),
    },
  }
}

export function createOrganization(config: OrganizationConfig = DEFAULT_CONFIG): Organization {
  if (typeof config.seed !== 'string' || config.seed.length === 0 || config.seed.length > 128) {
    throw new RangeError('シードは1〜128文字で指定してください。')
  }

  if (![12, 40, 80].includes(config.duration ?? 40)) throw new RangeError('実験期間は12・40・80ターンから選んでください。')
  const entryAge = config.entryAge ?? 22, retirementAge = config.retirementAge ?? 65
  if (!Number.isInteger(entryAge) || entryAge < 18 || entryAge > 30 || !Number.isInteger(retirementAge) || retirementAge < 50 || retirementAge > 75 || entryAge >= retirementAge) throw new RangeError('入社年齢は18〜30歳、定年は50〜75歳で指定してください。')
  if (config.retirementEnabled !== undefined && typeof config.retirementEnabled !== 'boolean') throw new RangeError('定年の有効・無効が不正です。')
  if (config.hiringCycle !== undefined && !['quarterly', 'annual'].includes(config.hiringCycle)) throw new RangeError('新卒採用の周期が不正です。')
  if (config.transferHiring !== undefined && !['current', 'linked'].includes(config.transferHiring)) throw new RangeError('転入者の採用基準が不正です。')
  if (!Number.isFinite(config.annualExitRate ?? .06) || (config.annualExitRate ?? .06) < 0 || (config.annualExitRate ?? .06) > 1) throw new RangeError('その他の退職年率は0〜1で指定してください。')
  for (const [label, value, max] of [['転職検討率', config.mobilityRate ?? .15, 1], ['転職に必要な見込み差', config.mobilityThreshold ?? 0, 100], ['仕事の運', config.workLuck ?? 0, 50], ['現職評価の誤差', config.performanceNoise ?? 0, 50], ['上位職適性の誤差', config.aptitudeNoise ?? 0, 50]] as const) {
    if (!Number.isFinite(value) || value < 0 || value > max) throw new RangeError(`${label}は0〜${max}で指定してください。`)
  }
  if (config.mobilityBasis !== undefined && !['rank', 'score'].includes(config.mobilityBasis)) throw new RangeError('転職の判断基準が不正です。')
  const employees: Employee[] = Array.from({ length: INITIAL_SEATS }, (_, index) => {
    const id = employeeId(index)
    const role: Role = index === 0 ? 'executive' : index <= 10 ? 'manager' : 'contributor'
    const teamIndex = role === 'manager' ? index - 1 : Math.floor((index - 11) / 10)
    return createEmployee(config, id, index, role, role === 'executive' ? null : `T${String(teamIndex + 1).padStart(2, '0')}`)
  })

  return {
    modelVersion: MODEL_VERSION,
    config: { ...config },
    employees,
    teams: Array.from({ length: 10 }, (_, index) => ({
      id: `T${String(index + 1).padStart(2, '0')}`,
      name: `チーム ${String(index + 1).padStart(2, '0')}`,
      managerId: employeeId(index + 1),
      memberIds: Array.from({ length: 10 }, (_, member) => employeeId(11 + index * 10 + member)),
    })),
  }
}
