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

interface Props {
  employee: Employee
  team: Team | undefined
  departedMonth?: number
}

export function EmployeeDetails({ employee, team, departedMonth }: Props) {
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
      <div className="profile-meta"><span className="role-chip">{ROLE_LABELS[employee.role]}</span><span>{team?.name ?? '経営チーム'}</span></div>
      {departedMonth !== undefined && <p className="departure-note">{departedMonth}か月目に自然退職。退職時の状態を表示しています。</p>}

      <div className="fit-score-panel">
        <p>{departedMonth === undefined ? '現在' : '退職時'}の役職との適合度</p>
        <div className="fit-score-value"><strong>{Math.round(currentFit)}</strong><span>/ 100</span><span className={`fit-label fit-${fitBand}`}>{FIT_LABELS[fitBand]}</span></div>
        <div className="score-track"><span className={`score-fill fit-${fitBand}`} style={{ width: `${currentFit}%` }} /></div>
      </div>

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

      <div className="latent-note"><CircleHelp size={15} /><p>表示はモデル内の潜在能力です。人事評価や実際の業績を表す値ではありません。</p></div>
    </aside>
  )
}
