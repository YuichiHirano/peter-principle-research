import { useEffect, useReducer } from 'react'
import type { BranchPoint } from '../../simulation/branch'
import type { SimulationState } from '../../domain/simulation'
import { createOrganization } from '../../simulation/initialize'
import { advanceMonth, createSimulation } from '../../simulation/month'

export const PLAYBACK_SPEEDS = [1, 4, 12] as const
export interface Playback { branch?: BranchPoint; simulation: SimulationState; comparison?: SimulationState; running: boolean; speed: number; limit: number }
export type PlaybackAction = { type: 'play' | 'pause' | 'step' | 'tick' | 'reset' } | { type: 'speed'; speed: number } | { type: 'replace'; branch?: BranchPoint; simulation: SimulationState; comparison?: SimulationState }
export function playbackReducer(state: Playback, action: PlaybackAction): Playback {
  switch (action.type) {
    case 'play': return { ...state, running: state.simulation.month < state.limit }
    case 'pause': return { ...state, running: false }
    case 'speed': return PLAYBACK_SPEEDS.includes(action.speed as 1 | 4 | 12) ? { ...state, speed: action.speed } : state
    case 'reset': return { ...state, branch: undefined, running: false, simulation: createSimulation(createOrganization(state.simulation.organization.config), state.simulation.policy), comparison: state.comparison ? createSimulation(createOrganization(state.simulation.organization.config), state.comparison.policy) : undefined }
    case 'replace': return { ...state, branch: action.branch, running: false, limit: action.simulation.organization.config.duration ?? 120, simulation: action.simulation, comparison: action.comparison }
    case 'tick': if (!state.running) return state
  }
  if (state.simulation.month >= state.limit || (action.type === 'step' && state.running)) return state
  const simulation = advanceMonth(state.simulation)
  return { ...state, simulation, comparison: state.comparison ? advanceMonth(state.comparison) : undefined, running: state.running && simulation.month < state.limit }
}
export function usePlayback() {
  const [state, dispatch] = useReducer(playbackReducer, undefined, () => ({ simulation: createSimulation(), comparison: createSimulation(undefined, { promotion: 'random' }), running: false, speed: 1, limit: 120 }))
  useEffect(() => {
    if (!state.running) return
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 1000 / state.speed)
    return () => window.clearInterval(timer)
  }, [state.running, state.speed])
  return { ...state, dispatch }
}
