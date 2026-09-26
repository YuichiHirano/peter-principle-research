import { useEffect, useState } from 'react'
import type { SimulationState } from '../../domain/simulation'
import type { Policy } from '../../domain/policy'
import type { BranchPoint } from '../../simulation/branch'
import { PolicyEditor } from './PolicyEditor'
export function BranchPanel({ state, company, running, branch, a, b, onBranch }: { state: SimulationState; company: 'A' | 'B'; running: boolean; branch?: BranchPoint; a: SimulationState; b: SimulationState; onBranch: (policy: Policy) => void }) {
  const [draft, setDraft] = useState(state.policy)
  const [error, setError] = useState('')
  useEffect(() => { setDraft(state.policy) }, [state.policy])
  return <details className="research-panel"><summary>現在の会社から制度を分岐</summary>{branch && <p className="help-text">{branch.source}社の{branch.month}月末から分岐中。分岐後の成果：A {(a.totals.grossOutput - branch.outputAtBranch).toFixed(1)} / B {(b.totals.grossOutput - branch.outputAtBranch).toFixed(1)}。上の累積値は分岐前を含みます。</p>}<p className="help-text">現在選択中の{company}社・{state.month}月末を両社へ複製します。Aは現制度を継続、Bは以下の制度を翌月から適用。社員・過去の評価・採用待ち・成果・他社の状態を引き継ぎます。一時停止中のみ実行できます。</p><form onSubmit={(e) => { e.preventDefault(); try { onBranch(draft); setError('') } catch (e) { setError(e instanceof Error ? e.message : '制度を確認してください。') } }}><PolicyEditor company="分岐後のB" policy={draft} onChange={setDraft} /><button disabled={running || state.month >= (state.organization.config.duration ?? 120)}>現在の{company}社から比較を始める</button><p role="alert">{error}</p></form></details>
}
