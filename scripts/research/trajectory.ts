import { createOrganization } from '../../src/simulation/initialize'
import { advanceMonth, createSimulation } from '../../src/simulation/month'
import { addExposure, emptyExposure, summarize } from '../../src/simulation/metrics'
import { pairSeed } from '../../src/simulation/batch'
import { CHECKPOINTS, MASTER_SEED, type Environment, type StudyPolicy } from './design'

export function trajectory(environment: Environment, method: StudyPolicy, replicate: number, compact = true) {
  const seed = pairSeed(MASTER_SEED, replicate)
  let state = createSimulation(createOrganization({ ...environment.config, seed }), method.policy)
  let exposure = emptyExposure()
  let promotionCount = 0, sourceAbilitySum = 0, targetAbilitySum = 0, vacancies = 0
  const rows = []
  for (let month = 1; month <= 240; month++) {
    state = advanceMonth(state)
    const report = state.reports.at(-1)!
    exposure = addExposure(exposure, report)
    vacancies += report.vacancyCount
    for (const event of report.events) if (event.kind === 'promotion' && event.fromRole === 'contributor') {
      promotionCount++
      sourceAbilitySum += event.employee.abilities.contributor
      targetAbilitySum += event.employee.abilities.manager
    }
    if (CHECKPOINTS.includes(month)) {
      const employees = state.organization.employees
      const meanAbility = (role: 'contributor' | 'manager' | 'executive') => {
        const people = employees.filter((p) => p.role === role)
        return people.length ? people.reduce((s, p) => s + p.abilities[role], 0) / people.length : null
      }
      const row = { environment: environment.id, family: environment.family, method: method.id, replicate, seed,
        ...summarize(state, exposure), ...state.totals,
        managerAbility: meanAbility('manager'), contributorAbility: meanAbility('contributor'), executiveAbility: meanAbility('executive'),
        fit: report.averageFit, mismatch: report.mismatchRate * 100, kpi: report.averageKpi,
        headcount: report.headcountEnd, vacancies, promotionCount, sourceAbilitySum, targetAbilitySum,
        promotedSource: promotionCount ? sourceAbilitySum / promotionCount : null,
        promotedTarget: promotionCount ? targetAbilitySum / promotionCount : null,
        marketOutput: state.totals.grossOutput + (state.rivals ?? []).reduce((s, r) => s + r.simulation.totals.grossOutput, 0),
        marketTransfers: exposure.incoming + (state.rivals ?? []).reduce((s, r) => s + r.history.reduce((n, p) => n + p.incoming, 0), 0),
      }
      if (Math.abs(row.output - row.grossOutput) > 1e-6 || row.headcount > 111 || row.month !== month) throw new Error('Accounting or state invariant failed')
      for (const value of Object.values(row)) if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Nonfinite result')
      rows.push(row)
    }
    if (compact) state = { ...state, reports: state.reports.slice(-12), departures: [] }
  }
  return rows
}
