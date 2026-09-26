import type { Policy } from '../domain/policy'
export const INDUSTRY_VERSION = 3
export const RIVAL_STRATEGIES = [
  { id: 'merit', name: 'MERIT', title: '現職能力重視', color: '#bc8251', description: '今の役職の能力を評価して昇進者を選ぶ。', policy: { promotion: 'performance' } },
  { id: 'nova', name: 'NOVA', title: '上位職適性重視', color: '#6884cb', description: '昇進先の役職の適性を評価して昇進者を選ぶ。', policy: { promotion: 'aptitude' } },
  { id: 'blend', name: 'BLEND', title: '現職と上位職を半々に評価', color: '#b477a2', description: '現職能力と上位職適性を50%ずつ評価する。', policy: { promotion: 'mixed', performanceWeight: .5, aptitudeWeight: .5 } },
  { id: 'chance', name: 'CHANCE', title: '抽選で昇進', color: '#60a5ad', description: '同じ役職の候補者から無作為に昇進者を選ぶ。', policy: { promotion: 'random' } },
] as const satisfies readonly { id: string; name: string; title: string; color: string; description: string; policy: Policy }[]
export const companyName = (id: string) => id === 'own' ? '自社' : RIVAL_STRATEGIES.find((s) => s.id === id)?.name ?? id
