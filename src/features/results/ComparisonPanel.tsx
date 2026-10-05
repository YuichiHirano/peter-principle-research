import { getCurrentFit, getFitBand } from '../../domain/organization'
import { PROMOTION_LABELS } from '../../domain/policy'
import type { SimulationState } from '../../domain/simulation'
export type Company = 'A' | 'B'
export function ComparisonPanel({ a, b, active, onSelect }: { a: SimulationState; b: SimulationState; active: Company; onSelect: (company: Company, employeeId?: string) => void }) {
  const mismatch = (state: SimulationState) => state.reports.at(-1)?.mismatchRate ?? state.organization.employees.filter((person) => getFitBand(getCurrentFit(person)) === 'low').length / Math.max(1, state.organization.employees.length)
  return <section className="comparison-panel" aria-label="AとBの比較"><div className="section-heading"><div><h2>A/B制度比較</h2><p>A/Bは各5社の市場。初期能力・環境・シードは共通。{a.turn}ターン目の2社を比較しています。</p><p className="result-metadata">シード <code>{a.organization.config.seed}</code> · モデル {a.organization.modelVersion}</p></div><div className="comparison-difference"><span>累積成果 B − A</span><strong>{(b.totals.grossOutput - a.totals.grossOutput).toLocaleString('ja-JP', { maximumFractionDigits: 1, signDisplay: 'always' })}</strong></div></div>
    <div className="company-tabs" role="group" aria-label="詳しく見る会社">{(['A', 'B'] as const).map((company) => <button key={company} aria-pressed={active === company} onClick={() => onSelect(company)}>{company}社を詳しく見る</button>)}</div>
    <div className="comparison-grid">{([{ company: 'A', state: a }, { company: 'B', state: b }] as const).map(({ company, state }) => {
      const executive = state.organization.employees.find((person) => person.role === 'executive')
      return <section className={`company-card ${active === company ? 'active-company' : ''}`} key={company} aria-label={`${company}社の組織`}>
        <div className="company-title"><strong>{company}</strong><span>{PROMOTION_LABELS[state.policy.promotion]}</span></div><div className="company-metrics"><span>累積成果 <b>{state.totals.grossOutput.toLocaleString('ja-JP', { maximumFractionDigits: 1 })}</b></span><span>不適合率 <b>{(mismatch(state) * 100).toFixed(1)}%</b></span><span>在籍 <b>{state.organization.employees.length}人</b></span></div>
        <div className="company-executive">{executive ? <button onClick={() => onSelect(company, executive.id)}>経営職 {executive.name} · 適合度 {Math.round(getCurrentFit(executive))}</button> : '経営職の空席'}</div>
        <div className="company-teams">{state.organization.teams.map((team) => { const manager = state.organization.employees.find((person) => person.id === team.managerId); return <button key={team.id} className={manager ? `fit-${getFitBand(getCurrentFit(manager))}` : 'vacancy-card'} onClick={() => onSelect(company, manager?.id)}><span>{team.name}</span><strong>{manager ? Math.round(getCurrentFit(manager)) : '空席'}</strong><small>実務 {team.memberIds.filter(Boolean).length}/{team.memberIds.length}人</small></button> })}</div>
        <p className="help-text">数字は管理職の役職適合度。チームを選ぶと「組織と人材」で社員詳細を表示します。</p>
      </section>
    })}</div><p className="help-text">不適合率の差 B − A：{((mismatch(b) - mismatch(a)) * 100).toFixed(1)}ポイント。高い適合度70〜100・中程度40〜69・低い0〜39。</p>
  </section>
}
