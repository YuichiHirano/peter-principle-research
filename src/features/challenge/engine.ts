import { ageAt, type OrganizationConfig } from '../../domain/organization'
import type { Policy } from '../../domain/policy'
import type { SimulationState } from '../../domain/simulation'
import { changePolicy } from '../../simulation/branch'
import { advanceWithOutlook, contrasts } from '../../simulation/channels'
import { createOrganization } from '../../simulation/initialize'
import { careerProspects, careerScore } from '../../simulation/market'
import { advanceTurn, createSimulation } from '../../simulation/turn'

export const PERIOD = 8
export const ROUNDS = 5
export const ANCHORS = [100, 50, 0]
export const title = (weight: number) => weight === 100 ? '現職重視' : weight === 0 ? '適性重視' : weight === 50 ? '折半' : `現職 ${weight}%`
export function rule(weight: number): Policy {
  return weight === 100 ? { promotion: 'performance' } : weight === 0 ? { promotion: 'aptitude' }
    : { promotion: 'mixed', performanceWeight: weight, aptitudeWeight: 100 - weight }
}

export interface Run {
  player: SimulationState
  fixed: SimulationState[]
}

export function opening(config: OrganizationConfig): Run {
  const org = createOrganization(config)
  return { player: createSimulation(org, rule(50)), fixed: ANCHORS.map(w => createSimulation(org, rule(w))) }
}

export function preview(state: SimulationState, weight: number) {
  const own = { ...state, policy: rule(weight) }
  const market = [own, ...state.rivals!.map(r => r.simulation)]
  const { employees, config } = state.organization
  const candidates = employees.filter(p => p.role === 'contributor').map(person => {
    const [here, ...others] = careerProspects(person, market)
    const best = others.sort((a, b) => b.outlook - a.outlook)[0]!
    const gap = best.outlook - here!.outlook
    return { person, score: careerScore(person, own), gap, destination: best.companyName,
      exposed: !!config.mobilityRate && gap > (config.mobilityThreshold ?? 0) + 1e-9 }
  }).sort((a,b) => b.score - a.score || (a.person.id < b.person.id ? -1 : 1))
  const exposed = candidates.filter(c => c.person.highAbility && c.exposed).sort((a,b) => b.gap - a.gap)
  const retiring = employees.filter(p => p.role !== 'contributor' && ageAt(p, state.turn + PERIOD) >= (config.retirementAge ?? 65))
  return { candidates, exposed, retiring }
}

export function period(state: SimulationState, weight: number, outlook = weight) {
  let next = changePolicy(state, rule(weight))
  for (let q = 0; q < PERIOD; q++) next = weight === outlook ? advanceTurn(next) : advanceWithOutlook(next, rule(outlook))
  return next
}

function outcomes(state: SimulationState) {
  const reports = state.reports.slice(-PERIOD)
  return {
    output: reports.reduce((s,r) => s + r.grossOutput, 0),
    exits: reports.reduce((s,r) => s + r.highAbilityDepartures, 0),
    promotions: reports.flatMap(r => r.events.filter(e => e.kind === 'promotion')),
    departures: reports.flatMap(r => r.events.filter(e => e.kind === 'departure' && e.reason === 'voluntary')),
  }
}

// All local alternatives start from the player's market. Fixed strategies
// instead carry their own independent histories from quarter zero.
export async function playRound(run: Run, weight: number, yieldFrame = async () => {}) {
  const other = weight >= 50 ? 0 : 100
  const player = period(run.player, weight)
  await yieldFrame()
  const alternate = period(run.player, other)
  await yieldFrame()
  const selection = outcomes(period(run.player, weight, other)).output
  await yieldFrame()
  const outlook = outcomes(period(run.player, other, weight)).output
  const actual = outcomes(player), counter = outcomes(alternate)
  const effects = contrasts([counter.output, outlook, selection, actual.output])
  const fixed: SimulationState[] = []
  for (const [i, state] of run.fixed.entries()) {
    await yieldFrame()
    fixed.push(period(state, ANCHORS[i]!))
  }
  return { player, fixed, weight, other, actual, counter, effects, alternate }
}

export type Round = Awaited<ReturnType<typeof playRound>>
