import type { OrganizationConfig } from '../domain/organization'
import type { Policy } from '../domain/policy'
import { createOrganization } from '../simulation/initialize'
import { createSimulation } from '../simulation/month'
export function object(value: unknown): Record<string, unknown> { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('データ形式が不正です。'); return value as Record<string, unknown> }
export function keys(value: Record<string, unknown>, allowed: string[]) { if (Object.keys(value).some((k) => !allowed.includes(k))) throw new Error('未対応の項目が含まれています。') }
const number = (min: number, max: number) => (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const oneOf = (...values: unknown[]) => (v: unknown) => values.includes(v)
const boolean = (v: unknown) => typeof v === 'boolean'
export const integer = (value: unknown, min: number, max: number): value is number => number(min, max)(value) && Number.isInteger(value)
function shape(value: unknown, rules: Record<string, (v: unknown) => boolean>, required: string[]) { const data = object(value); keys(data, Object.keys(rules)); for (const key of required) if (!(key in data)) throw new Error(`${key}がありません。`); for (const [k, v] of Object.entries(data)) if (!rules[k]!(v)) throw new Error(`${k}の値・型・範囲が不正です。`); return data }
export function validateConfig(value: unknown): OrganizationConfig {
  const data = shape(value, { seed: (v) => typeof v === 'string' && v.length >= 1 && v.length <= 128, correlation: number(0, 1), duration: oneOf(36, 120, 240), workLuck: number(0, 50), performanceNoise: number(0, 50), aptitudeNoise: number(0, 50), growthEnabled: boolean, learningRate: number(0, 5), learningVariation: number(0, 1), behaviorResponse: number(0, 1), developmentAlignment: number(0, 1), promotionPreference: number(0, 1), payPreference: number(0, 1), specialtyPreference: number(0, 1), offerRate: number(0, 1), marketPay: number(0, 3), switchingCost: number(0, 40), marketNoise: number(0, 50), scenarioId: oneOf('ace', 'noise', 'retention', 'incentives'), scenarioVersion: oneOf(1) }, ['seed', 'correlation'])
  if (('scenarioId' in data) !== ('scenarioVersion' in data)) throw new Error('シナリオIDと版を両方指定してください。')
  const config = data as unknown as OrganizationConfig; createOrganization(config); return config
}
export function validatePolicy(value: unknown, legacy = false): Policy {
  // Version 1.0 recipes with zero training reproduce exactly; active training cannot be migrated.
  if (legacy) {
    const source = { ...object(value) }
    if (source.trainingTime !== undefined && source.trainingTime !== 0) throw new Error('研修を使用した旧版の保存は再現できません。元のモデル1.0.0で開いてください。')
    if (source.trainingTarget !== undefined && !oneOf('all', 'candidates')(source.trainingTarget)) throw new Error('trainingTargetの値が不正です。')
    if (source.trainingDirection !== undefined && !oneOf('current', 'next')(source.trainingDirection)) throw new Error('trainingDirectionの値が不正です。')
    delete source.trainingTime; delete source.trainingTarget; delete source.trainingDirection
    value = source
  }
  const data = shape(value, { promotion: oneOf('performance', 'random', 'aptitude', 'mixed'), performanceWeight: number(0, 100), aptitudeWeight: number(0, 100), growthWeight: number(0, 100), evaluationWindow: oneOf(1, 3, 12), performanceReward: number(0, 100), learningReward: number(0, 100), salaryMultiplier: number(.5, 3), performanceBonus: number(0, 1), specialistEnabled: boolean, specialistThreshold: number(0, 100), specialistPremium: number(0, 1) }, ['promotion'])
  const policy = data as unknown as Policy; createSimulation(undefined, policy); return policy
}
