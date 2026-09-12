export type PromotionRule = 'performance' | 'random' | 'aptitude' | 'mixed'
export interface Policy { readonly promotion: PromotionRule; readonly performanceWeight?: number; readonly aptitudeWeight?: number; readonly growthWeight?: number; readonly evaluationWindow?: 1 | 3 | 12; readonly trainingTime?: number; readonly trainingTarget?: 'all' | 'candidates'; readonly trainingDirection?: 'current' | 'next'; readonly performanceReward?: number; readonly learningReward?: number; readonly salaryMultiplier?: number; readonly performanceBonus?: number; readonly specialistEnabled?: boolean; readonly specialistThreshold?: number; readonly specialistPremium?: number }
export const DEFAULT_POLICY: Policy = { promotion: 'performance' }
export const PROMOTION_LABELS: Record<PromotionRule, string> = { performance: '実績順', random: '候補者から抽選', aptitude: '上位職適性重視', mixed: '実績・適性・成長の混合' }

export function promotionWeights(policy: Policy): { performance: number; aptitude: number; growth: number } {
  if (policy.promotion === 'performance' || policy.promotion === 'random') return { performance: 1, aptitude: 0, growth: 0 }
  if (policy.promotion === 'aptitude') return { performance: 0, aptitude: 1, growth: 0 }
  const performance = policy.performanceWeight ?? 50, aptitude = policy.aptitudeWeight ?? 50, growth = policy.growthWeight ?? 0
  if (![performance, aptitude, growth].every((value) => Number.isFinite(value) && value >= 0 && value <= 100) || performance + aptitude + growth === 0) throw new RangeError('昇進の重みは0〜100で指定し、合計を0より大きくしてください。')
  return { performance: performance / (performance + aptitude + growth), aptitude: aptitude / (performance + aptitude + growth), growth: growth / (performance + aptitude + growth) }
}

export function learningRewardShare(policy: Policy): number {
  const performance = policy.performanceReward ?? 100, learning = policy.learningReward ?? 0
  if (![performance, learning].every((value) => Number.isFinite(value) && value >= 0 && value <= 100)) throw new RangeError('行動評価の重みは0〜100で指定してください。')
  return performance + learning ? learning / (performance + learning) : 0
}
