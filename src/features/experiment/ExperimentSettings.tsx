import { useState } from 'react'
import { PROMOTION_LABELS, type Policy, type PromotionRule } from '../../domain/policy'
import type { OrganizationConfig } from '../../domain/organization'
export function NumberControl({ label, value, onChange, min, max, step = 1, hint }: { label: string; value: number; onChange: (value: number) => void; min: number; max: number; step?: number; hint?: string }) {
  return <div className="number-control"><label><span>{label}</span><input aria-label={label} type="number" min={min} max={max} step={step} required value={Number.isFinite(value) ? value : ''} onChange={(event) => onChange(event.target.valueAsNumber)} /></label><input aria-label={`${label} スライダー`} type="range" min={min} max={max} step={step} value={Number.isFinite(value) ? value : min} onInput={(event) => onChange(Number(event.currentTarget.value))} onChange={(event) => onChange(Number(event.target.value))} />{hint && <small>{hint}</small>}</div>
}
export function ExperimentSettings({ config, policy, policyB, onStart }: { config: OrganizationConfig; policy: Policy; policyB: Policy; onStart: (config: OrganizationConfig, policy: Policy, policyB: Policy) => void }) {
  const [correlation, setCorrelation] = useState(config.correlation)
  const [promotion, setPromotion] = useState(policy.promotion)
  const [promotionB, setPromotionB] = useState(policyB.promotion)
  const [error, setError] = useState('')
  return <details className="settings-panel"><summary>実験の条件 <span>能力の共通性 {config.correlation}</span></summary><form onSubmit={(event) => { event.preventDefault(); try { onStart({ ...config, correlation }, { ...policy, promotion }, { ...policyB, promotion: promotionB }); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : '設定を確認してください。') } }}>
    <h3>両社共通の環境</h3><NumberControl label="能力の共通性" value={correlation} onChange={setCorrelation} min={0} max={1} step={0.05} hint="0：役職が変わると必要な能力は無関係に近い。1：すべての役職で共通する強み。隣接する役職の初期潜在尺度の相関です。" />
    <h3>会社ごとの制度</h3><div className="policy-settings"><label className="select-control">A社の昇進制度<select aria-label="A社の昇進制度" value={promotion} onChange={(event) => setPromotion(event.target.value as PromotionRule)}>{Object.entries(PROMOTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="select-control">B社の昇進制度<select aria-label="B社の昇進制度" value={promotionB} onChange={(event) => setPromotionB(event.target.value as PromotionRule)}>{Object.entries(PROMOTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
    <p className="help-text">上位職適性重視では誤差（標準偏差10ポイント）のある検査を使い、候補者1人・1回につき1の費用がかかります。潜在能力そのものは選抜に使いません。</p><div className="settings-actions"><p>編集した条件は「この条件で始める」で適用します。同じ基礎乱数を使い、0か月からやり直します。{(correlation !== config.correlation || promotion !== policy.promotion || promotionB !== policyB.promotion) && <strong> 未適用の変更があります。</strong>}</p><button className="advance-button" type="submit">この条件で始める</button></div>{error && <p role="alert">{error}</p>}
  </form></details>
}
