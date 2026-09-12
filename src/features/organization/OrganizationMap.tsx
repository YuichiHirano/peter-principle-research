import { Crown, UserRound } from 'lucide-react'
import { ROLE_LABELS, type Employee, type Organization } from '../../domain/organization'

import { displayedScore, displayBand, displayLabel, scoreText, type DisplayMode, type ObservedScores } from './display'

interface Props {
  organization: Organization
  selectedId: string
  query: string
  mode?: DisplayMode
  scores?: ObservedScores
  onSelect: (id: string) => void
}

export function matchesEmployee(employee: Employee, query: string): boolean {
  const normalized = query.replace(/\s/g, '').toLowerCase()
  return `${employee.name}${employee.id}${ROLE_LABELS[employee.role]}${employee.specialist ? '専門職' : ''}`.replace(/\s/g, '').toLowerCase().includes(normalized)
}

export function OrganizationMap({ organization, selectedId, query, onSelect, mode = 'potential', scores = {} }: Props) {
  const score = (person: Employee) => displayedScore(person, mode, scores)
  const scoreLabel = mode === 'potential' ? '適合度' : '観測評価'
  const byId = new Map(organization.employees.map((employee) => [employee.id, employee]))
  const executive = organization.employees.find((employee) => employee.role === 'executive')
  const executiveFit = executive ? displayBand(score(executive)) : 'medium'
  const managerCount = organization.employees.filter((employee) => employee.role === 'manager').length
  const contributorCount = organization.employees.filter((employee) => employee.role === 'contributor').length

  function employeeLabel(employee: Employee): string {
    const value = score(employee)
    return `${employee.id} ${employee.name}、${ROLE_LABELS[employee.role]}、${scoreLabel} ${scoreText(value)}、${displayLabel(value)}`
  }

  return (
    <div className="organization-map" aria-label="組織マップ">
      <div className="executive-level">
        <span className="level-caption"><span>01</span> 経営職 · {executive ? 1 : 0}人</span>
        {executive ? <button
          className={`executive-card ${selectedId === executive.id ? 'selected' : ''} ${!matchesEmployee(executive, query) ? 'search-dimmed' : ''}`}
          aria-label={employeeLabel(executive)} aria-pressed={selectedId === executive.id}
          onClick={() => onSelect(executive.id)}
        >
          <span className={`person-avatar fit-${executiveFit}`}><Crown size={20} strokeWidth={1.6} /></span>
          <span className="executive-person"><strong>{executive.name}</strong><small>経営チーム</small></span>
          <span className={`mini-score fit-${executiveFit}`}>{scoreText(score(executive))}</span>
        </button> : <div className="executive-card vacancy-card" aria-label="経営職の空席"><Crown size={19} /><span>経営職の空席<small>候補者待ち</small></span></div>}
        <div className="executive-stem" aria-hidden="true" />
      </div>

      <div className="teams-label"><span className="level-caption"><span>02</span> 管理職 · {managerCount}人</span><span className="level-caption"><span>03</span> 実務担当 · {contributorCount}人</span></div>
      <div className="teams-grid">
        {organization.teams.map((team) => {
          const manager = team.managerId ? byId.get(team.managerId) : undefined
          const band = manager ? displayBand(score(manager)) : 'medium'
          const hasSelected = selectedId === manager?.id || team.memberIds.includes(selectedId)
          return (
            <section className={`team-card ${hasSelected ? 'team-selected' : ''}`} key={team.id} aria-label={team.name}>
              <div className="team-card-label"><span>{team.name}</span><span>{team.memberIds.filter(Boolean).length}/{team.memberIds.length}人</span></div>
              {manager ? <button
                className={`manager-person ${selectedId === manager.id ? 'selected' : ''} ${!matchesEmployee(manager, query) ? 'search-dimmed' : ''}`}
                aria-label={employeeLabel(manager)} aria-pressed={selectedId === manager.id}
                onClick={() => onSelect(manager.id)}
              >
                <span className={`person-avatar fit-${band}`}><UserRound size={17} /></span>
                <span className="manager-name">{manager.name}</span>
                <span className="manager-score">{scoreText(score(manager))}</span>
              </button> : <div className="manager-vacancy" aria-label={`${team.name} 管理職の空席`}><UserRound size={17} />管理職の空席</div>}
              <div className="team-divider" aria-hidden="true"><span /></div>
              <div className="team-members">
                {team.memberIds.map((id, index) => {
                  if (!id) return <span key={`vacant-${index}`} className="member-dot vacant-dot" aria-label={`${team.name} 実務担当の空席`} title="実務担当の空席・採用待ち">−</span>
                  const employee = byId.get(id)!
                  const fit = displayBand(score(employee))
                  return (
                    <button key={id}
                      className={`member-dot fit-${fit} ${selectedId === id ? 'selected' : ''} ${!matchesEmployee(employee, query) ? 'search-dimmed' : ''}`}
                      onClick={() => onSelect(id)}
                      aria-label={employeeLabel(employee)} aria-pressed={selectedId === id}
                      title={`${employee.name} · ${scoreLabel} ${scoreText(score(employee))} (${displayLabel(score(employee))})`}
                    >{scoreText(score(employee))}</button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
      <div className="map-footer"><span className="map-footer-icon"><UserRound size={13} /></span>数字は{scoreLabel}。未観測は「—」。社員を選ぶと、詳しい記録が見られます。</div>
    </div>
  )
}

export function EmployeeList({ organization, selectedId, query, onSelect, mode = 'potential', scores = {} }: Props) {
  const score = (person: Employee) => displayedScore(person, mode, scores)
  const scoreLabel = mode === 'potential' ? '適合度' : '観測評価'
  const employees = organization.employees.filter((employee) => matchesEmployee(employee, query))
  return (
    <div className="employee-table-wrap">
      {employees.length === 0 ? <div className="no-results">該当する社員がいません。名前・社員ID・役職で検索できます。</div> : (
        <table className="employee-table"><caption className="sr-only">社員一覧</caption>
          <thead><tr><th scope="col">社員</th><th scope="col">役職</th><th scope="col">所属</th><th scope="col">{scoreLabel}</th></tr></thead>
          <tbody>{employees.map((employee) => {
            const fit = displayBand(score(employee))
            const team = organization.teams.find((item) => item.id === employee.teamId)
            return <tr key={employee.id} className={selectedId === employee.id ? 'selected-row' : ''}>
              <td><button onClick={() => onSelect(employee.id)} aria-pressed={selectedId === employee.id}><strong>{employee.name}</strong><span>{employee.id}</span></button></td>
              <td>{ROLE_LABELS[employee.role]}{employee.specialist && employee.role === 'contributor' ? ' · 専門職' : ''}</td><td>{team?.name ?? '経営チーム'}</td>
              <td><span className={`table-fit fit-${fit}`}>{scoreText(score(employee))}<small>{displayLabel(score(employee))}</small></span></td>
            </tr>
          })}</tbody>
        </table>
      )}
    </div>
  )
}
