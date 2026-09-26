import {
  DEFAULT_CONFIG,
  MODEL_VERSION,
  type Employee,
  type Organization,
  type OrganizationConfig,
  type Role,
} from '../domain/organization'
import { HIGH_ABILITY_THRESHOLD } from './constants'
import { keyedNormal } from './random'

const FAMILY_NAMES = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田']
const GIVEN_NAMES = ['葵', '悠', '陽菜', '蓮', '美月', '湊', '結衣', '樹', '紬', '律', '楓', '晴']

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
  nameIndex: number,
  role: Role,
  teamId: string | null,
): Employee {
  const latent = generateLatentAbilities(config.seed, id, config.correlation)
  return {
    id,
    name: `${FAMILY_NAMES[nameIndex % FAMILY_NAMES.length]} ${GIVEN_NAMES[Math.floor(nameIndex / FAMILY_NAMES.length) % GIVEN_NAMES.length]}`,
    role,
    teamId,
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

  if (![36, 120, 240].includes(config.duration ?? 120)) throw new RangeError('実験期間は36・120・240か月から選んでください。')
  for (const [label, value, max] of [['転職検討率', config.mobilityRate ?? 1, 1], ['転職に必要な見込み差', config.mobilityThreshold ?? 0, 100], ['仕事の運', config.workLuck ?? 0, 50], ['現職評価の誤差', config.performanceNoise ?? 0, 50], ['上位職適性の誤差', config.aptitudeNoise ?? 10, 50]] as const) {
    if (!Number.isFinite(value) || value < 0 || value > max) throw new RangeError(`${label}は0〜${max}で指定してください。`)
  }
  if (config.mobilityBasis !== undefined && !['rank', 'score'].includes(config.mobilityBasis)) throw new RangeError('転職の判断基準が不正です。')
  const employees: Employee[] = Array.from({ length: 111 }, (_, index) => {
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
