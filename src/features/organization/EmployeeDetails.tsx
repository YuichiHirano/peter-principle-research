import { ArrowUpRight, CircleHelp, UserRound } from 'lucide-react'
import { ageAt, FIT_LABELS, getCurrentFit, getFitBand, ROLE_LABELS, ROLES, type Employee, type Team } from '../../domain/organization'
import type { SimulationState } from '../../domain/simulation'
import { EmployeeTimeline } from './EmployeeTimeline'
import { aggregatePerformance } from '../../simulation/evaluation'
import { careerProspects } from '../../simulation/market'
interface Props { employee: Employee; team: Team | undefined; departedTurn?: number; departureReason?: 'natural' | 'voluntary' | 'retirement'; state?: SimulationState }
export function EmployeeDetails({ employee, team, departedTurn, departureReason, state }: Props) {
  const last = state?.reports.slice().reverse().find((r) => r.observations.some((o) => o.employeeId === employee.id))
  const observation = last?.observations.find((o) => o.employeeId === employee.id)
  const aggregate = observation && last && state ? aggregatePerformance(state.reports.filter((r) => r.turn < last.turn), observation, state.policy.evaluationWindow ?? 1) : undefined
  const fit = getCurrentFit(employee), band = getFitBand(fit)
  const bestRole = ROLES.reduce((best, role) => employee.abilities[role] > employee.abilities[best] ? role : best)
  const companies = state ? [state, ...(state.rivals ?? []).map((r) => r.simulation)] : []
  const employer = companies.find((c) => c.organization.employees.some((p) => p.id === employee.id))
  const prospects = employer ? careerProspects(employee, companies).sort((a, b) => b.outlook - a.outlook) : []
  return <aside id="employee-profile" className="employee-details" aria-label="社員詳細" aria-live="polite">
    <div className={`profile-avatar fit-${band}`}><UserRound size={31} strokeWidth={1.5}/></div><div className="profile-title"><h2>{employee.name}</h2><span className="employee-id">{employee.id}</span></div>
    <div className="profile-meta"><span className="role-chip">{ROLE_LABELS[employee.role]}</span><span>{team?.name ?? '経営チーム'}</span></div>
    {departedTurn !== undefined && <p className="departure-note">{departedTurn}ターン目に{departureReason === 'voluntary' ? '転職' : departureReason === 'retirement' ? '定年退職' : 'その他の退職'}。自社を離れた時点の役職を表示しています。</p>}
    <p className="profile-age">{ageAt(employee, departedTurn ?? state?.turn ?? 0).toFixed(2)}歳 · {employee.entryType === 'graduate' ? '新卒として入社' : '開始時から在籍'}{(state?.organization.config.retirementEnabled ?? true) && ` · 定年 ${state?.organization.config.retirementAge ?? 65}歳`}</p><div className="fit-score-panel"><p>表示中の役職との適合度</p><div className="fit-score-value"><strong>{Math.round(fit)}</strong><span>/ 100</span><span className={`fit-label fit-${band}`}>{FIT_LABELS[band]}</span></div><div className="score-track"><span className={`score-fill fit-${band}`} style={{ width: `${fit}%` }}/></div></div>
    <section className="ability-section" aria-label="役職別の適性"><div className="section-label"><h3>役職ごとの固定能力</h3><span>入社時から不変</span></div>{ROLES.map((role) => <div className={`ability-row ${employee.role === role ? 'current-role' : ''}`} key={role}><div className="ability-row-label"><span>{ROLE_LABELS[role]}{employee.role === role && <small>表示中の役職</small>}</span><strong>{employee.abilities[role].toFixed(1)}</strong></div><div className="ability-track"><span style={{ width: `${employee.abilities[role]}%` }}/></div></div>)}</section>
    <div className="profile-insight"><ArrowUpRight size={18}/><div><strong>最も高い能力：{ROLE_LABELS[bestRole]}</strong><p>{employee.abilities[bestRole].toFixed(1)} / 100</p></div></div>
    {!departedTurn && <section className="observed-evidence"><h3>企業別の昇進の見込み</h3>{employee.role === 'executive' ? <p className="help-text">経営層より上の役職がないため、昇進目的の転職はしません。</p> : <><div className="decision-table" tabIndex={0}><table><caption>現在の候補者構成で比較（0〜100の指数）</caption><thead><tr><th>企業</th><th>評価点</th><th>見込み</th><th>同職の空席</th></tr></thead><tbody>{prospects.map((p) => <tr key={p.companyId} className={p.companyId === employer?.companyId ? 'winner-row' : ''}><td>{p.companyName}{p.companyId === employer?.companyId && <small>在籍</small>}</td><td>{p.score.toFixed(1)}</td><td>{p.outlook.toFixed(1)}</td><td>{p.vacancies}</td></tr>)}</tbody></table></div><p className="help-text">見込みは{state?.organization.config.mobilityBasis === 'score' ? '本人の能力を各社の制度で評価した点数' : '評価点の候補者内での百分位順位'}です。真の昇進確率ではありません。最大の会社を希望し、空席がなければ待機します。同点なら残留します。</p></>}</section>}
    <section className="observed-evidence" aria-label="会社が観測した評価"><h3>会社に見えている評価</h3><dl><div><dt>直近の観測</dt><dd>{observation ? `${observation.score.toFixed(1)} / 100` : '未観測'}</dd></div><div><dt>評価した役職</dt><dd>{observation ? `${last!.turn}ターン目 · ${ROLE_LABELS[observation.role]}` : '—'}</dd></div><div><dt>{state?.policy.evaluationWindow ?? 1}ターン窓の平均</dt><dd>{aggregate ? `${aggregate.performance.toFixed(1)}（${aggregate.observedTurns}観測）` : '未観測'}</dd></div></dl><p className="help-text">会社の選抜では観測誤差を含む評価を使います。転職希望では本人が固定能力を把握していると仮定します。</p></section>
    {state && <EmployeeTimeline state={state} id={employee.id}/>}
    <div className="latent-note"><CircleHelp size={15}/><p>本人の能力は転職・昇進後も変わりません。会社の平均能力は、人員構成や役職の変化によって変わります。</p></div>
  </aside>
}
