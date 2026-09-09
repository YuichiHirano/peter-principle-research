import { PROMOTION_LABELS, type Policy, type PromotionRule } from '../../domain/policy'
import { NumberControl } from './NumberControl'
export function PolicyEditor({ company, policy, onChange }: { company: string; policy: Policy; onChange: (policy: Policy) => void }) {
  const performance = policy.performanceWeight ?? 50, aptitude = policy.aptitudeWeight ?? 50, sum = performance + aptitude
  return <fieldset className="policy-editor"><legend>{company}社の制度</legend><label className="select-control">昇進制度<select aria-label={`${company}社の昇進制度`} value={policy.promotion} onChange={(event) => onChange({ ...policy, promotion: event.target.value as PromotionRule })}>{Object.entries(PROMOTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    {policy.promotion === 'mixed' && <><NumberControl label={`${company}社 実績の重み`} value={performance} onChange={(performanceWeight) => onChange({ ...policy, performanceWeight })} min={0} max={100} /><NumberControl label={`${company}社 適性の重み`} value={aptitude} onChange={(aptitudeWeight) => onChange({ ...policy, aptitudeWeight })} min={0} max={100} /><p className="help-text">合計 {sum}。{sum > 0 ? `実績 ${(performance / sum * 100).toFixed(0)}%・適性 ${(aptitude / sum * 100).toFixed(0)}% に正規化` : '少なくとも1つの重みを0より大きくしてください。'}</p></>}
  </fieldset>
}
