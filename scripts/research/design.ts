import type { OrganizationConfig } from '../../src/domain/organization'
import type { Policy } from '../../src/domain/policy'
export const STUDY_ID = 'peter-promotion-market-2026-09'
export const MASTER_SEED = 'peter-promotion-market-fixed-v2'
export const CHECKPOINTS = [36, 120, 240]
export const BASE_CONFIG: OrganizationConfig = { seed: MASTER_SEED, correlation: .5, duration: 240, workLuck: 0, performanceNoise: 0, aptitudeNoise: 10, mobilityRate: 1, mobilityThreshold: 0, mobilityBasis: 'rank' }
export interface StudyPolicy { id: string; label: string; policy: Policy }
export interface Environment { id: string; family: string; n: number; config: OrganizationConfig; policies: StudyPolicy[] }
const performance: StudyPolicy = { id: 'performance', label: '現職能力重視', policy: { promotion: 'performance' } }
const random: StudyPolicy = { id: 'random', label: '抽選', policy: { promotion: 'random' } }
const aptitude: StudyPolicy = { id: 'aptitude', label: '上位職適性重視', policy: { promotion: 'aptitude' } }
const mixed: StudyPolicy = { id: 'mixed', label: '現職50%・上位職50%', policy: { promotion: 'mixed', performanceWeight: 50, aptitudeWeight: 50 } }
export function makeDesign(): Environment[] {
  const environments: Environment[] = []
  for (const mobilityRate of [0, 1]) for (const correlation of [0, .5, 1]) for (const performanceNoise of [0, 15]) {
    const family = mobilityRate ? 'mobility' : 'selection'
    environments.push({ id: `${family}-r${correlation}-e${performanceNoise}`, family, n: 64, config: { ...BASE_CONFIG, mobilityRate, correlation, performanceNoise }, policies: [performance, random, aptitude, mixed] })
  }
  return environments
}
