import { PROMOTION_LABELS, type Policy, type PromotionRule } from '../../domain/policy'
import { NumberControl } from './NumberControl'
export function PolicyEditor({ company, policy, onChange }: { company: string; policy: Policy; onChange: (policy: Policy) => void }) {
  const performance = policy.performanceWeight ?? 50, aptitude = policy.aptitudeWeight ?? 50, sum = performance + aptitude
  return <fieldset className="policy-editor"><legend>{company}社の制度</legend><label className="select-control">昇進制度<select aria-label={`${company}社の昇進制度`} value={policy.promotion} onChange={(event) => onChange({ ...policy, promotion: event.target.value as PromotionRule })}>{Object.entries(PROMOTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="select-control">評価期間<select aria-label={`${company}社の評価期間`} value={policy.evaluationWindow ?? 1} onChange={(event) => onChange({ ...policy, evaluationWindow: Number(event.target.value) as 1 | 4 | 12 })}>{[1, 4, 12].map((turns) => <option key={turns} value={turns}>{turns === 1 ? '3か月（1ターン）' : `${turns / 4}年（${turns}ターン）`}</option>)}</select></label><p className="help-text">同じ会社・役職で観測した現職評価を平均します。長期評価は四半期ごとの観測誤差をならします。</p>
    {policy.promotion === 'mixed' && <><NumberControl label={`${company}社 現職能力の重み`} value={performance} onChange={(performanceWeight) => onChange({ ...policy, performanceWeight })} min={0} max={100} /><NumberControl label={`${company}社 上位職適性の重み`} value={aptitude} onChange={(aptitudeWeight) => onChange({ ...policy, aptitudeWeight })} min={0} max={100} /><p className="help-text">{sum > 0 ? `現職能力 ${(performance / sum * 100).toFixed(0)}%・上位職適性 ${(aptitude / sum * 100).toFixed(0)}% に正規化` : '少なくとも1つの重みを0より大きくしてください。'}</p></>}
  </fieldset>
}
