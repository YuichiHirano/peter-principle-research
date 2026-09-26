import { useState } from 'react'
import type { Policy } from '../../domain/policy'
import type { OrganizationConfig } from '../../domain/organization'
import { NumberControl } from './NumberControl'
import { PolicyEditor } from './PolicyEditor'
export function ExperimentSettings({ config, policy, policyB, onStart, expanded = false }: { expanded?: boolean; config: OrganizationConfig; policy: Policy; policyB: Policy; onStart: (config: OrganizationConfig, policy: Policy, policyB: Policy) => void }) {
  const [draft, setDraft] = useState(config), [a, setA] = useState(policy), [b, setB] = useState(policyB), [error, setError] = useState('')
  const changed = JSON.stringify([draft, a, b]) !== JSON.stringify([config, policy, policyB])
  return <details className="settings-panel" open={expanded || undefined}><summary>実験の条件 <span>能力の共通性 {config.correlation}</span></summary><form onSubmit={(event) => { event.preventDefault(); try { onStart(draft, a, b); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : '設定を確認してください。') } }}>
    <h3>全社共通の環境</h3><p className="help-text">能力は入社時から固定です。各社は同じ能力分布・111席で始まり、昇進・転職・退職・採用によって構成が変わります。</p>
    <label className="select-control">実験期間<select aria-label="実験期間" value={draft.duration ?? 120} onChange={(event) => setDraft({ ...draft, duration: Number(event.target.value) as 36 | 120 | 240 })}>{[36, 120, 240].map((months) => <option key={months} value={months}>{months / 12}年（{months}か月）</option>)}</select></label>
    <div className="seed-controls"><label>シード<input aria-label="シード" value={draft.seed} onChange={(event) => setDraft({ ...draft, seed: event.target.value })} required maxLength={128} /></label><button type="button" className="secondary-button" onClick={() => { const next = { ...config, seed: crypto.randomUUID() }; onStart(next, policy, policyB); setDraft(next); setA(policy); setB(policyB); setError('') }}>別の会社を生成</button></div>
    <NumberControl label="能力の共通性" value={draft.correlation} onChange={(correlation) => setDraft({ ...draft, correlation })} min={0} max={1} step={0.05} hint="隣接役職の潜在尺度の相関ρ。0は独立、1は共通の能力。" />
    <div className="environment-grid"><NumberControl label="仕事の運" value={draft.workLuck ?? 0} onChange={(workLuck) => setDraft({ ...draft, workLuck })} min={0} max={50} hint="実成果の月ごとの変動。標準偏差を%で指定します。" /><NumberControl label="現職評価の誤差" value={draft.performanceNoise ?? 0} onChange={(performanceNoise) => setDraft({ ...draft, performanceNoise })} min={0} max={50} hint="現職能力の評価に加える正規誤差の標準偏差。0〜100に切り詰めます。" /><NumberControl label="上位職適性の誤差" value={draft.aptitudeNoise ?? 10} onChange={(aptitudeNoise) => setDraft({ ...draft, aptitudeNoise })} min={0} max={50} hint="昇進先の能力を測定する誤差。0は完全な測定です。" /></div>
    <h3>企業間の転職</h3><NumberControl label="転職を検討する社員（月率%）" value={(draft.mobilityRate ?? 1) * 100} onChange={(v) => setDraft({ ...draft, mobilityRate: v / 100 })} min={0} max={100} hint="100%では全員が毎月比較します。当月に採用・昇進した社員と経営層は対象外。0%で転職なしの対照実験ができます。" />
    <label className="select-control">昇進の見込みの比較方法<select aria-label="昇進の見込みの比較方法" value={draft.mobilityBasis ?? 'rank'} onChange={(e) => setDraft({ ...draft, mobilityBasis: e.target.value as 'rank' | 'score' })}><option value="rank">評価制度＋社内候補との競争（順位）</option><option value="score">評価制度による本人の評価点</option></select></label>
    <NumberControl label="移動に必要な見込みの差" value={draft.mobilityThreshold ?? 0} onChange={(mobilityThreshold) => setDraft({ ...draft, mobilityThreshold })} min={0} max={100} hint="0〜100の見込み指数の差が、この値を超える会社を希望します。同点なら残留。" />
    <p className="help-text">本人は固定能力と各社の制度・候補者の能力を知っていると仮定します。最も見込みが高い会社の同じ役職の空席に応募し、応募が競合したら受入企業の制度で選びます。空席がなければ残留します。見込み指数は昇進確率ではありません。</p>
    <h3>A/Bで比較する自社の制度</h3><div className="policy-settings"><PolicyEditor company="A" policy={a} onChange={setA} /><PolicyEditor company="B" policy={b} onChange={setB} /></div>
    <p className="help-text">A/Bそれぞれに他社4社を含む市場を作ります。同じ初期条件から、自社制度の違いが企業間の移動と成果に及ぼす影響を比較できます。</p><div className="settings-actions"><p>条件の適用で0か月から再開します。{changed && <strong> 未適用の変更があります。</strong>}</p><button className="advance-button" type="submit">この条件で始める</button></div>{error && <p role="alert">{error}</p>}
  </form></details>
}
