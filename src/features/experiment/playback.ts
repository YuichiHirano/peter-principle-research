import { advanceRival, createIndustry, type RivalState } from '../../simulation/industry'
import { readShareHash } from '../../persistence/share'
import { useEffect, useReducer } from 'react'
import type { BranchPoint } from '../../simulation/branch'
import type { SimulationState } from '../../domain/simulation'
import { createOrganization } from '../../simulation/initialize'
import { advanceMonth, createSimulation } from '../../simulation/month'

export const PLAYBACK_SPEEDS = [1, 4, 12] as const
export interface Playback { rivals?: RivalState[]; initialError?: string; branch?: BranchPoint; simulation: SimulationState; comparison?: SimulationState; running: boolean; speed: number; limit: number }
export type PlaybackAction = { type: 'play' | 'pause' | 'step' | 'tick' | 'reset' } | { type: 'speed'; speed: number } | { type: 'replace'; branch?: BranchPoint; simulation: SimulationState; comparison?: SimulationState }
export function playbackReducer(state: Playback, action: PlaybackAction): Playback {
  switch (action.type) {
    case 'play': return { ...state, running: state.simulation.month < state.limit }
    case 'pause': return { ...state, running: false }
    case 'speed': return PLAYBACK_SPEEDS.includes(action.speed as 1 | 4 | 12) ? { ...state, speed: action.speed } : state
    case 'reset': return { ...state, rivals: createIndustry(state.simulation.organization.config), branch: undefined, running: false, simulation: createSimulation(createOrganization(state.simulation.organization.config), state.simulation.policy), comparison: state.comparison ? createSimulation(createOrganization(state.simulation.organization.config), state.comparison.policy) : undefined }
    case 'replace': return { ...state, rivals: createIndustry(action.simulation.organization.config, action.simulation.month), initialError: undefined, branch: action.branch, running: false, limit: action.simulation.organization.config.duration ?? 120, simulation: action.simulation, comparison: action.comparison }
    case 'tick': if (!state.running) return state
  }
  if (state.simulation.month >= state.limit || (action.type === 'step' && state.running)) return state
  const simulation = advanceMonth(state.simulation)
  return { ...state, rivals: (state.rivals ?? createIndustry(state.simulation.organization.config, state.simulation.month)).map(advanceRival), simulation, comparison: state.comparison ? advanceMonth(state.comparison) : undefined, running: state.running && simulation.month < state.limit }
}
export function usePlayback() {
  const [state, dispatch] = useReducer(playbackReducer, undefined, () => { const fallback: Playback = { rivals: createIndustry(createOrganization().config), simulation: createSimulation(), comparison: createSimulation(undefined, { promotion: 'random' }), running: false, speed: 1, limit: 120 }; try { const shared = readShareHash(window.location.hash); if (!shared) return fallback; const initial = createOrganization(shared.config); return { ...fallback, rivals: createIndustry(shared.config), simulation: createSimulation(initial, shared.policyA), comparison: createSimulation(initial, shared.policyB), limit: shared.config.duration ?? 120 } } catch (e) { return { ...fallback, initialError: `共有条件を読み込めませんでした。標準条件で表示しています。${e instanceof Error ? e.message : ''}` } } })
  useEffect(() => {
    if (!state.running) return
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 1000 / state.speed)
    return () => window.clearInterval(timer)
  }, [state.running, state.speed])
  return { ...state, dispatch }
}
