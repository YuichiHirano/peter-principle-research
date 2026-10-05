export type PromotionRule = 'performance' | 'random' | 'aptitude' | 'mixed'
export interface Policy { readonly promotion: PromotionRule; readonly performanceWeight?: number; readonly aptitudeWeight?: number; readonly evaluationWindow?: 1 | 4 | 12 }
export const DEFAULT_POLICY: Policy = { promotion: 'performance' }
export const PROMOTION_LABELS: Record<PromotionRule, string> = { performance: '現職能力重視', random: '候補者から抽選', aptitude: '上位職適性重視', mixed: '現職能力・上位職適性の混合' }
export function promotionWeights(policy: Policy): { performance: number; aptitude: number } {
  if (policy.promotion === 'performance' || policy.promotion === 'random') return { performance: 1, aptitude: 0 }
  if (policy.promotion === 'aptitude') return { performance: 0, aptitude: 1 }
  const performance = policy.performanceWeight ?? 50, aptitude = policy.aptitudeWeight ?? 50
  if (![performance, aptitude].every((value) => Number.isFinite(value) && value >= 0 && value <= 100) || performance + aptitude === 0) throw new RangeError('昇進の重みは0〜100で指定し、合計を0より大きくしてください。')
  return { performance: performance / (performance + aptitude), aptitude: aptitude / (performance + aptitude) }
}
