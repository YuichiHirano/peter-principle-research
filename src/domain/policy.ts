export type PromotionRule = 'performance' | 'random'
export interface Policy { readonly promotion: PromotionRule }
export const DEFAULT_POLICY: Policy = { promotion: 'performance' }
export const PROMOTION_LABELS: Record<PromotionRule, string> = { performance: '実績順', random: '候補者から抽選' }
