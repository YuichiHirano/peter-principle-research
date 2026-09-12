import { SCENARIOS, type Scenario } from './scenarios'
export function ScenariosPanel({ onSelect }: { onSelect: (scenario: Scenario) => void }) {
  return <details className="research-panel scenario-panel"><summary>問いから始める — 4つのシナリオ</summary><div className="scenario-grid">{SCENARIOS.map((s, index) => <article key={s.id}><span className="panel-eyebrow">EXPERIMENT 0{index + 1} · v{s.version}</span><h3>{s.title}</h3><strong>{s.question}</strong><p>{s.premise}</p><p className="help-text">見るところ：{s.watch}</p><button onClick={() => onSelect(s)}>この問いで始める：{s.title}</button></article>)}</div><p className="help-text">適用すると0か月から新しく開始します。結果はその都度計算されます。「実験の条件」で前提や制度を変えて、問いを広げてみましょう。</p></details>
}
