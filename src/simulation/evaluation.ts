import type { MonthlyReport, PerformanceObservation } from '../domain/simulation'
export function evaluationHistory(reports: readonly MonthlyReport[], current: PerformanceObservation, window: number): PerformanceObservation[] {
  const previous = window > 1 ? reports.slice(-(window - 1)).flatMap((report) => report.observations.filter((item) => item.employeeId === current.employeeId && item.role === current.role)) : []
  return [...previous, current]
}
export function aggregatePerformance(reports: readonly MonthlyReport[], current: PerformanceObservation, window: number): { performance: number; observedMonths: number } {
  const observations = evaluationHistory(reports, current, window)
  return { performance: observations.reduce((sum, item) => sum + item.score, 0) / observations.length, observedMonths: observations.length }
}

export function estimateGrowth(reports: readonly MonthlyReport[], current: PerformanceObservation): { estimatedGrowth: number; growthSlope: number | null; growthObservationMonths: number } {
  const samples = reports.slice(-11).flatMap((report) => report.observations.filter((item) => item.employeeId === current.employeeId && item.role === current.role).map((item) => ({ month: report.month, score: item.score })))
  samples.push({ month: (reports.at(-1)?.month ?? 0) + 1, score: current.score })
  if (samples.length < 2) return { estimatedGrowth: 50, growthSlope: null, growthObservationMonths: samples.length }
  const meanMonth = samples.reduce((sum, item) => sum + item.month, 0) / samples.length
  const meanScore = samples.reduce((sum, item) => sum + item.score, 0) / samples.length
  const denominator = samples.reduce((sum, item) => sum + (item.month - meanMonth) ** 2, 0)
  const growthSlope = samples.reduce((sum, item) => sum + (item.month - meanMonth) * (item.score - meanScore), 0) / denominator
  return { estimatedGrowth: Math.min(100, Math.max(0, 50 + 10 * growthSlope)), growthSlope, growthObservationMonths: samples.length }
}
