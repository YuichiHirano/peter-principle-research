import { useState } from 'react'
import type { Policy } from '../../domain/policy'
import type { OrganizationConfig } from '../../domain/organization'
import { NumberControl } from './NumberControl'
import { PolicyEditor } from './PolicyEditor'
export function ExperimentSettings({ config, policy, policyB, onStart }: { config: OrganizationConfig; policy: Policy; policyB: Policy; onStart: (config: OrganizationConfig, policy: Policy, policyB: Policy) => void }) {
  const [draft, setDraft] = useState(config)
  const [a, setA] = useState(policy), [b, setB] = useState(policyB)
  const [error, setError] = useState('')
  const changed = JSON.stringify([draft, a, b]) !== JSON.stringify([config, policy, policyB])
  return <details className="settings-panel"><summary>実験の条件 <span>能力の共通性 {config.correlation}</span></summary><form onSubmit={(event) => { event.preventDefault(); try { onStart(draft, a, b); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : '設定を確認してください。') } }}>
    <h3>両社共通の環境</h3><div className="seed-controls"><label>シード<input aria-label="シード" value={draft.seed} onChange={(event) => setDraft({ ...draft, seed: event.target.value })} required maxLength={128} /></label><button type="button" className="secondary-button" onClick={() => { const next = { ...config, seed: crypto.randomUUID() }; onStart(next, policy, policyB); setDraft(next); setA(policy); setB(policyB); setError('') }}>別の会社を生成</button></div><p className="help-text">シードは1〜128文字。同じシードなら同じ初期社員、新しいシードならA/B共通の新しい社員になります。「別の会社を生成」は適用済みの制度を使います。</p><NumberControl label="能力の共通性" value={draft.correlation} onChange={(correlation) => setDraft({ ...draft, correlation })} min={0} max={1} step={0.05} hint="0：役職が変わると必要な能力は無関係に近い。1：すべての役職で共通する強み。隣接する役職の初期潜在尺度の相関です。" />
    <div className="environment-grid"><NumberControl label="仕事の運" value={draft.workLuck ?? 0} onChange={(workLuck) => setDraft({ ...draft, workLuck })} min={0} max={50} hint="実成果を上下させる月ごとの偶然。標準偏差を%で指定します。" /><NumberControl label="現職評価の誤差" value={draft.performanceNoise ?? 0} onChange={(performanceNoise) => setDraft({ ...draft, performanceNoise })} min={0} max={50} hint="成果はそのまま、会社に見える評価にだけ加わる誤差。標準偏差をポイントで指定。" /><NumberControl label="上位職適性の誤差" value={draft.aptitudeNoise ?? 10} onChange={(aptitudeNoise) => setDraft({ ...draft, aptitudeNoise })} min={0} max={50} hint="昇進先の適性を測る検査の誤差。0は測定が完全な理想条件です。" /></div><h3>会社ごとの制度</h3><div className="policy-settings"><PolicyEditor company="A" policy={a} onChange={setA} /><PolicyEditor company="B" policy={b} onChange={setB} /></div>
    <p className="help-text">適性を使う制度は、上で指定した誤差のある検査を使い、候補者1人・1回につき1の費用がかかります。実績と適性を同じ0〜100の尺度で加重平均し、同点なら社員ID順に選びます。</p><div className="settings-actions"><p>編集した条件は「この条件で始める」で適用します。同じ基礎乱数を使い、0か月からやり直します。{changed && <strong> 未適用の変更があります。</strong>}</p><button className="advance-button" type="submit">この条件で始める</button></div>{error && <p role="alert">{error}</p>}
  </form></details>
}
