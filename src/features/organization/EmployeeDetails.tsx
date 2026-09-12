import { ArrowUpRight, CircleHelp, UserRound } from 'lucide-react'
import {
  FIT_LABELS,
  getCurrentFit,
  getFitBand,
  ROLE_LABELS,
  ROLES,
  type Employee,
  type Team,
} from '../../domain/organization'

import type { SimulationState } from '../../domain/simulation'
import { EmployeeTimeline } from './EmployeeTimeline'
import { aggregatePerformance, estimateGrowth } from '../../simulation/evaluation'

interface Props {
  employee: Employee
  team: Team | undefined
  departedMonth?: number
  departureReason?: 'natural' | 'voluntary'
  state?: SimulationState
}

export function EmployeeDetails({ employee, team, departedMonth, departureReason, state }: Props) {
  const lastObservationReport = state?.reports.slice().reverse().find((report) => report.observations.some((item) => item.employeeId === employee.id))
  const observation = lastObservationReport?.observations.find((item) => item.employeeId === employee.id)
  const aggregate = observation && lastObservationReport && state ? aggregatePerformance(state.reports.filter((report) => report.month < lastObservationReport.month), observation, state.policy.evaluationWindow ?? 1) : undefined
  const growth = observation && lastObservationReport && state ? estimateGrowth(state.reports.filter((report) => report.month < lastObservationReport.month), observation) : undefined
  const assessmentEvent = state?.reports.flatMap((report) => report.events).reverse().find((event) => event.kind === 'promotion' && event.candidates.some((candidate) => candidate.employeeId === employee.id && candidate.estimatedAptitude !== null))
  const assessment = assessmentEvent?.kind === 'promotion' ? assessmentEvent.candidates.find((candidate) => candidate.employeeId === employee.id) : undefined
  const initial = state?.initialOrganization.employees.find((person) => person.id === employee.id)
  const trajectory = [ ...(initial ? [{ month: 0, employee: initial }] : []), ...(state?.reports.flatMap((report) => { const person = report.employees.find((item) => item.id === employee.id); return person ? [{ month: report.month, employee: person }] : [] }) ?? []) ]
  const allocation = state?.reports.at(-1)?.allocations.find((item) => item.employeeId === employee.id)
  const compensation = state?.reports.at(-1)?.compensation.find((item) => item.employeeId === employee.id)
  const currentFit = getCurrentFit(employee)
  const fitBand = getFitBand(currentFit)
  const strongestRole = ROLES.reduce((best, role) => employee.abilities[role] > employee.abilities[best] ? role : best)
  const strongestScore = employee.abilities[strongestRole]
  const gap = strongestScore - currentFit

  return (
    <aside id="employee-profile" className="employee-details" aria-label="社員詳細" aria-live="polite">
      <div className="panel-eyebrow"><span>EMPLOYEE PROFILE</span><UserRound size={15} /></div>
      <div className={`profile-avatar fit-${fitBand}`}><UserRound size={31} strokeWidth={1.5} /></div>
      <div className="profile-title"><h2>{employee.name}</h2><span className="employee-id">{employee.id}</span></div>
      <div className="profile-meta"><span className="role-chip">{ROLE_LABELS[employee.role]}{employee.specialist && employee.role === 'contributor' ? ' · 専門職' : ''}</span><span>{team?.name ?? '経営チーム'}</span></div>
      {departedMonth !== undefined && <p className="departure-note">{departedMonth}か月目に{departureReason === 'voluntary' ? '転職' : '自然退職'}。退職時の状態を表示しています。</p>}

      <div className="fit-score-panel">
        <p>{departedMonth === undefined ? '現在' : '退職時'}の役職との適合度</p>
        <div className="fit-score-value"><strong>{Math.round(currentFit)}</strong><span>/ 100</span><span className={`fit-label fit-${fitBand}`}>{FIT_LABELS[fitBand]}</span></div>
        <div className="score-track"><span className={`score-fill fit-${fitBand}`} style={{ width: `${currentFit}%` }} /></div>
      </div>

      <section className="observed-evidence" aria-label="会社が観測した評価"><h3>会社に見えている評価</h3><dl><div><dt>直近の観測</dt><dd>{observation ? `${observation.score.toFixed(1)} / 100` : '未観測'}</dd></div><div><dt>評価した時点・役職</dt><dd>{observation ? `${lastObservationReport!.month}か月目 · ${ROLE_LABELS[observation.role]}` : '稼働後に評価されます'}</dd></div><div><dt>{state?.policy.evaluationWindow ?? 1}か月窓の平均</dt><dd>{aggregate ? `${aggregate.performance.toFixed(1)}（実観測${aggregate.observedMonths}か月）` : '未観測'}</dd></div><div><dt>成長の見込み（推定）</dt><dd>{growth ? `${growth.estimatedGrowth.toFixed(1)} / 100 · ${growth.growthObservationMonths}観測${growth.growthSlope === null ? '（履歴不足の中立値）' : ''}` : '未観測'}</dd></div><div><dt>上位職の適性推定</dt><dd>{assessment && assessmentEvent?.kind === 'promotion' ? `${assessment.estimatedAptitude!.toFixed(1)} · ${ROLE_LABELS[assessmentEvent.employee.role]}（${assessmentEvent.month}か月目）` : '未受検'}</dd></div></dl><p className="help-text">観測評価と潜在能力は別の値です。推定適性は検査した当時の値です。成長推定には測定誤差や学習機会・上司の変化も入ります。</p></section>
      {compensation && <p className="help-text">当月の支給：基本給与 {compensation.basePay.toFixed(1)} ＋ 実績連動 {compensation.performancePay.toFixed(1)} ＋ 専門職 {compensation.specialistPay.toFixed(1)} ＝ {compensation.totalPay.toFixed(1)}</p>}
      <section className="employee-wellbeing"><h3>満足度 {employee.satisfaction?.toFixed(1) ?? '65.0'} / 100</h3><details><summary>希望と満足度の内訳</summary><p className="help-text">昇進 {((employee.preferences?.promotion ?? 1/3) * 100).toFixed(0)}%・報酬 {((employee.preferences?.pay ?? 1/3) * 100).toFixed(0)}%・専門性 {((employee.preferences?.specialty ?? 1/3) * 100).toFixed(0)}%</p>{employee.satisfactionFactors && <dl>{Object.entries({ '報酬への納得': employee.satisfactionFactors.pay, '昇進への納得': employee.satisfactionFactors.career, '仕事の手応え（観測）': employee.satisfactionFactors.work, '専門性への納得': employee.satisfactionFactors.specialty, '期待給与': employee.satisfactionFactors.expectedPay, '実際の給与': employee.satisfactionFactors.actualPay, 'これまでの昇進見送り': employee.satisfactionFactors.missedPromotions }).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value.toFixed(1)}</dd></div>)}</dl>}<p className="help-text">希望と観測された手応えから計算。内訳を重み付けし、前月の満足度も70%残します。</p></details></section>
      <section className="ability-section" aria-label="役職別の適性">
        <div className="section-label"><h3>役職ごとの適性</h3><span>潜在値</span></div>
        <p className="section-description">役割が変わると、活きる強みも変わります。</p>
        {ROLES.map((role) => (
          <div className={`ability-row ${employee.role === role ? 'current-role' : ''}`} key={role}>
            <div className="ability-row-label"><span>{ROLE_LABELS[role]}{employee.role === role && <small>現在</small>}</span><strong>{Math.round(employee.abilities[role])}</strong></div>
            <div className="ability-track"><span style={{ width: `${employee.abilities[role]}%` }} /></div>
          </div>
        ))}
      </section>

      <div className="profile-insight"><ArrowUpRight size={18} /><div><strong>{gap >= 10 ? '別の役割にも、可能性が。' : 'この役割に、強みがあります。'}</strong><p>{gap >= 10
        ? `${employee.name.split(' ')[0]}さんは、${ROLE_LABELS[strongestRole]}の適性が現在の役職より${Math.round(gap)}ポイント高くなっています。`
        : `この社員の適性は${ROLE_LABELS[strongestRole]}で最も高く、現在の役職との差は${Math.round(gap)}ポイントです。`}</p></div></div>

      {allocation && <p className="help-text">当月の時間：実務 {(allocation.work * 100).toFixed(0)}%・研修 {(allocation.training * 100).toFixed(0)}%・学習 {(allocation.learning * 100).toFixed(0)}%・指標対策 {(allocation.gaming * 100).toFixed(0)}%。研修先：{ROLE_LABELS[allocation.trainingRole]}。研修費 {allocation.trainingCost.toFixed(1)}。</p>}
      <details className="employee-history"><summary>能力の歩み（{trajectory.length}時点）</summary><p className="help-text">学習特性 {employee.learningFactor?.toFixed(2) ?? '1.00'}倍。月初の役職での経験が月末に反映されます。</p><div className="decision-table" tabIndex={0}><table><caption>月末の能力。0か月目は初期値。</caption><thead><tr><th>月</th><th>役職</th><th>実務</th><th>管理</th><th>経営</th></tr></thead><tbody>{trajectory.map(({ month, employee: person }) => <tr key={month}><td>{month}</td><td>{ROLE_LABELS[person.role]}</td>{ROLES.map((role) => <td key={role}>{person.abilities[role].toFixed(1)}</td>)}</tr>)}</tbody></table></div></details>
      {state && <EmployeeTimeline state={state} id={employee.id} />}
      <div className="latent-note"><CircleHelp size={15} /><p>表示はモデル内の潜在能力です。人事評価や実際の業績を表す値ではありません。</p></div>
    </aside>
  )
}
