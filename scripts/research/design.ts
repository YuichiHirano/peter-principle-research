import type { OrganizationConfig } from '../../src/domain/organization'
import type { Policy } from '../../src/domain/policy'
import { RIVAL_STRATEGIES } from '../../src/simulation/industry'

export const STUDY_ID = 'peter-lab-2026-09'
export const MASTER_SEED = 'peter-research-2026-09-fixed-v1'
export const CHECKPOINTS = [36, 120, 240]
export const BASE_CONFIG: OrganizationConfig = {
  seed: MASTER_SEED, correlation: .5, duration: 240,
  workLuck: 0, performanceNoise: 0, aptitudeNoise: 10,
  growthEnabled: false, learningRate: .6, learningVariation: .3,
  behaviorResponse: 0, developmentAlignment: 1,
  promotionPreference: .5, payPreference: .5, specialtyPreference: .5,
  offerRate: 0, marketPay: 1.2, switchingCost: 10, marketNoise: 10,
}
export interface StudyPolicy { id: string; label: string; policy: Policy }
export interface Environment { id: string; family: string; n: number; config: OrganizationConfig; policies: StudyPolicy[] }
const performance: StudyPolicy = { id: 'performance', label: '実績選抜', policy: { promotion: 'performance' } }
const random: StudyPolicy = { id: 'random', label: '抽選', policy: { promotion: 'random' } }
const aptitude: StudyPolicy = { id: 'aptitude', label: '適性検査', policy: { promotion: 'aptitude' } }
const mixed: StudyPolicy = { id: 'mixed', label: '実績50%・適性50%', policy: { promotion: 'mixed', performanceWeight: 50, aptitudeWeight: 50, growthWeight: 0 } }
export function makeDesign(): Environment[] {
  const environments: Environment[] = []
  const add = (family: string, suffix: string, config: Partial<OrganizationConfig>, policies: StudyPolicy[], n = 128) => environments.push({ id: `${family}-${suffix}`, family, n, config: { ...BASE_CONFIG, ...config }, policies })
  for (const correlation of [0, .25, .5, .75, 1]) for (const performanceNoise of [0, 15, 30])
    add('selection', `r${correlation}-e${performanceNoise}`, { correlation, performanceNoise }, [performance, random, aptitude, mixed], 256)
  for (const correlation of [0, .5, 1]) for (const performanceNoise of [0, 20])
    add('window', `r${correlation}-e${performanceNoise}`, { correlation, performanceNoise, workLuck: 20 }, [performance, ...([3, 12] as const).map((evaluationWindow) => ({ id: `window${evaluationWindow}`, label: `${evaluationWindow}か月評価`, policy: { promotion: 'performance' as const, evaluationWindow } }))])
  for (const correlation of [0, .5, 1]) for (const aptitudeNoise of [0, 30])
    add('assessment', `r${correlation}-e${aptitudeNoise}`, { correlation, aptitudeNoise }, [performance, aptitude, mixed])
  for (const learningRate of [.2, .6, 1.2])
    add('training', `l${learningRate}`, { growthEnabled: true, learningRate }, [performance,
      { id: 'current10', label: '全員・現職研修10%', policy: { promotion: 'performance', trainingTime: .1, trainingDirection: 'current', trainingTarget: 'all' } },
      { id: 'current20', label: '全員・現職研修20%', policy: { promotion: 'performance', trainingTime: .2, trainingDirection: 'current', trainingTarget: 'all' } },
      { id: 'next20', label: '全員・上位職研修20%', policy: { promotion: 'performance', trainingTime: .2, trainingDirection: 'next', trainingTarget: 'all' } },
      { id: 'candidate20', label: '候補・上位職研修20%', policy: { promotion: 'performance', trainingTime: .2, trainingDirection: 'next', trainingTarget: 'candidates' } },
    ])
  for (const learningRate of [.6, 1.2]) for (const developmentAlignment of [0, .3, 1])
    add('incentives', `l${learningRate}-a${developmentAlignment}`, { growthEnabled: true, learningRate, developmentAlignment, behaviorResponse: .8 }, [performance,
      { id: 'learning50', label: '実務50%・学習50%を評価', policy: { promotion: 'performance', performanceReward: 50, learningReward: 50 } },
    ])
  for (const marketPay of [1.1, 1.3, 1.5]) for (const specialty of [false, true])
    add('retention', `p${marketPay}-${specialty ? 'specialty' : 'balanced'}`, { offerRate: .05, marketPay, ...(specialty ? { specialtyPreference: .9, promotionPreference: .3 } : {}) }, [performance,
      { id: 'specialist', label: '専門職・手当30%', policy: { promotion: 'performance', specialistEnabled: true, specialistThreshold: 65, specialistPremium: .3 } },
      { id: 'recognition', label: '専門職・手当0%', policy: { promotion: 'performance', specialistEnabled: true, specialistThreshold: 65, specialistPremium: 0 } },
      { id: 'salary110', label: '基本給与10%増', policy: { promotion: 'performance', salaryMultiplier: 1.1 } },
    ])
  for (const [suffix, config] of [['baseline', {}], ['growth', { growthEnabled: true }], ['market', { offerRate: .05, marketPay: 1.3, specialtyPreference: .9, promotionPreference: .3 }]] as const)
    add('bundles', suffix, config, [performance, ...RIVAL_STRATEGIES.filter((s) => s.id !== 'merit').map((s) => ({ id: s.id, label: s.name, policy: s.policy }))])
  return environments
}
