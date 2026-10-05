import { SCENARIOS, type Scenario } from './scenarios'
export function ScenariosPanel({ onSelect }: { onSelect: (scenario: Scenario) => void }) {
  return <details className="research-panel scenario-panel"><summary>設定例（4シナリオ）</summary><div className="scenario-grid">{SCENARIOS.map((s) => <article key={s.id}><h3>{s.title}</h3><p>{s.premise}</p><p className="help-text">比較する指標：{s.watch}</p><button onClick={() => onSelect(s)}>この設定例で開始：{s.title}</button></article>)}</div><p className="help-text">適用すると全社を0ターンから再開します。環境と制度は下の「実験の条件」で変更できます。</p></details>
}
