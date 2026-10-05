import { DEFAULT_CONFIG } from '../../domain/organization'
import type { Experiment } from '../../simulation/batch'
export interface Scenario { id: string; version: number; title: string; question: string; premise: string; watch: string; experiment: Experiment }
export const SCENARIOS: readonly Scenario[] = [
 { id: 'ace', version: 3, title: '現職能力と上位職適性', question: '役職間で能力の相関が弱いとき、誰を昇進させるか。', premise: '能力の共通性0.2。現職能力重視と上位職適性重視を比較。', watch: '累積成果・管理職の適合度・企業間の移動', experiment: { config: { ...DEFAULT_CONFIG, seed: 'scenario-ace', correlation: .2 }, policyA: { promotion: 'performance' }, policyB: { promotion: 'aptitude' } } },
 { id: 'noise', version: 3, title: '評価誤差と評価期間', question: '評価期間を延ばすと、昇進後の適合度は変わるか。', premise: '現職評価誤差20。1ターン評価と12ターン評価を比較。', watch: '昇進理由・観測評価と固定能力の差', experiment: { config: { ...DEFAULT_CONFIG, seed: 'scenario-noise', performanceNoise: 20 }, policyA: { promotion: 'performance', evaluationWindow: 1 }, policyB: { promotion: 'performance', evaluationWindow: 12 } } },
 { id: 'sorting', version: 3, title: '能力に合う企業への転職', question: '評価制度の違いによって、各社にどのような人材が集まるか。', premise: '役職能力は独立。全員が毎四半期、最も昇進の見込みが高い企業を比較。', watch: '各社の入社・転出・社員詳細の企業別見込み', experiment: { config: { ...DEFAULT_CONFIG, seed: 'scenario-sorting', correlation: 0, mobilityRate: 1 }, policyA: { promotion: 'mixed' }, policyB: { promotion: 'performance' } } },
 { id: 'closed', version: 3, title: '転職のない組織', question: '人材の移動がない場合、制度だけでどの差が生まれるか。', premise: '転職検討率0%。自然退職・内部昇進・外部採用は継続。', watch: '累積成果・適合度・昇進後の能力', experiment: { config: { ...DEFAULT_CONFIG, seed: 'scenario-closed', mobilityRate: 0 }, policyA: { promotion: 'performance' }, policyB: { promotion: 'random' } } },
]
