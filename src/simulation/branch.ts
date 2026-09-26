import type { Policy } from '../domain/policy'
import type { SimulationState } from '../domain/simulation'
import { createSimulation } from './month'
export interface BranchPoint { month: number; outputAtBranch: number; source: 'A' | 'B' }
export function changePolicy(state: SimulationState, policy: Policy): SimulationState {
  createSimulation(state.organization, policy, state.companyId, false) // Validate without advancing or replacing employees.
  return { ...state, policy: { ...policy }, policyTimeline: [...state.policyTimeline.filter((entry) => entry.month < state.month), { month: state.month, policy: { ...policy } }] }
}
export function branchCompany(state: SimulationState, policyB: Policy) {
  return { a: changePolicy(structuredClone(state), state.policy), b: changePolicy(structuredClone(state), policyB) }
}
