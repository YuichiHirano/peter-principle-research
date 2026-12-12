import { FIT_LABELS, ROLE_LABELS, getCurrentFit, getFitBand, type Employee } from '../../domain/organization'
export type DisplayMode = 'potential' | 'observed'
export type ObservedScores = Readonly<Record<string, number | undefined>>
export function displayedScore(employee: Employee, mode: DisplayMode, scores: ObservedScores): number | undefined { return mode === 'potential' ? getCurrentFit(employee) : scores[employee.id] }
export function displayBand(score: number | undefined) { return score === undefined ? 'unobserved' : getFitBand(score) }
export function displayLabel(score: number | undefined) { return score === undefined ? '未観測' : FIT_LABELS[getFitBand(score)] }
export function scoreText(score: number | undefined) { return score === undefined ? '—' : Math.round(score) }

// A complete number should find one person, not everyone sharing its prefix.
export function matchesEmployee(employee: Employee, query: string): boolean {
  const normalized = query.replace(/\s/g, '').toLowerCase()
  if (/^human-\d+$/.test(normalized)) return employee.name === normalized
  return [employee.name, employee.id, ROLE_LABELS[employee.role]].some(value =>
    value.replace(/\s/g, '').toLowerCase().includes(normalized))
}
