import type { OrganizationConfig } from '../domain/organization'
import type { Policy } from '../domain/policy'
import { createOrganization } from '../simulation/initialize'
import { createSimulation } from '../simulation/turn'
export function object(value: unknown): Record<string, unknown> { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('データ形式が不正です。'); return value as Record<string, unknown> }
export function keys(value: Record<string, unknown>, allowed: string[]) { if (Object.keys(value).some((k) => !allowed.includes(k))) throw new Error('未対応の項目が含まれています。') }
const number = (min: number, max: number) => (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const oneOf = (...values: unknown[]) => (v: unknown) => values.includes(v)
export const integer = (value: unknown, min: number, max: number): value is number => number(min, max)(value) && Number.isInteger(value)
function shape(value: unknown, rules: Record<string, (v: unknown) => boolean>, required: string[]) { const data = object(value); keys(data, Object.keys(rules)); for (const key of required) if (!(key in data)) throw new Error(`${key}がありません。`); for (const [k, v] of Object.entries(data)) if (!rules[k]!(v)) throw new Error(`${k}の値・型・範囲が不正です。`); return data }
export function validateConfig(value: unknown): OrganizationConfig {
  const data = shape(value, { seed: (v) => typeof v === 'string' && v.length >= 1 && v.length <= 128, correlation: number(0, 1), duration: oneOf(12, 40, 80), workLuck: number(0, 50), performanceNoise: number(0, 50), aptitudeNoise: number(0, 50), mobilityRate: number(0, 1), mobilityThreshold: number(0, 100), mobilityBasis: oneOf('rank', 'score'), scenarioId: oneOf('ace', 'noise', 'sorting', 'closed'), scenarioVersion: oneOf(3), entryAge: (v) => integer(v, 18, 30), retirementAge: (v) => integer(v, 50, 75), retirementEnabled: (v) => typeof v === 'boolean', annualExitRate: number(0, 1), hiringCycle: oneOf('quarterly', 'annual'), transferHiring: oneOf('current', 'linked') }, ['seed', 'correlation'])
  if (('scenarioId' in data) !== ('scenarioVersion' in data)) throw new Error('シナリオIDと版を両方指定してください。')
  const config = data as unknown as OrganizationConfig; createOrganization(config); return config
}
export function validatePolicy(value: unknown): Policy {
  const data = shape(value, { promotion: oneOf('performance', 'random', 'aptitude', 'mixed'), performanceWeight: number(0, 100), aptitudeWeight: number(0, 100), evaluationWindow: oneOf(1, 4, 12) }, ['promotion'])
  const policy = data as unknown as Policy; createSimulation(undefined, policy, 'own', false); return policy
}
