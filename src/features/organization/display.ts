import { FIT_LABELS, getCurrentFit, getFitBand, type Employee } from '../../domain/organization'
export type DisplayMode = 'potential' | 'observed'
export type ObservedScores = Readonly<Record<string, number | undefined>>
export function displayedScore(employee: Employee, mode: DisplayMode, scores: ObservedScores): number | undefined { return mode === 'potential' ? getCurrentFit(employee) : scores[employee.id] }
export function displayBand(score: number | undefined) { return score === undefined ? 'unobserved' : getFitBand(score) }
export function displayLabel(score: number | undefined) { return score === undefined ? '未観測' : FIT_LABELS[getFitBand(score)] }
export function scoreText(score: number | undefined) { return score === undefined ? '—' : Math.round(score) }
