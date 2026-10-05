import type { Policy } from '../domain/policy'
import type { SimulationState } from '../domain/simulation'
import { createSimulation } from './turn'
export interface BranchPoint { turn: number; outputAtBranch: number; source: 'A' | 'B' }
export function changePolicy(state: SimulationState, policy: Policy): SimulationState {
  createSimulation(state.organization, policy, state.companyId, false) // Validate without advancing or replacing employees.
  return { ...state, policy: { ...policy }, policyTimeline: [...state.policyTimeline.filter((entry) => entry.turn < state.turn), { turn: state.turn, policy: { ...policy } }] }
}
export function branchCompany(state: SimulationState, policyB: Policy) {
  return { a: changePolicy(structuredClone(state), state.policy), b: changePolicy(structuredClone(state), policyB) }
}
