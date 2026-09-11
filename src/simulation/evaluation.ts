import type { MonthlyReport, PerformanceObservation } from '../domain/simulation'
export function evaluationHistory(reports: readonly MonthlyReport[], current: PerformanceObservation, window: number): PerformanceObservation[] {
  const previous = window > 1 ? reports.slice(-(window - 1)).flatMap((report) => report.observations.filter((item) => item.employeeId === current.employeeId && item.role === current.role)) : []
  return [...previous, current]
}
export function aggregatePerformance(reports: readonly MonthlyReport[], current: PerformanceObservation, window: number): { performance: number; observedMonths: number } {
  const observations = evaluationHistory(reports, current, window)
  return { performance: observations.reduce((sum, item) => sum + item.score, 0) / observations.length, observedMonths: observations.length }
}
