import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { restoreSession, captureSession } from '../../persistence/session'
import { advanceWithOutlook, channelConfig, contrasts, summarize } from '../../simulation/channels'
import { advanceTurn } from '../../simulation/turn'
import { opening, period, playRound, preview, rule } from './engine'
import { replicate } from './replication'

const company = () => opening(channelConfig(0,.02,3))

it('gives the same events as the quarterly market when selection and outlook agree', () => {
  let state = company().player
  for (let i = 0; i < 4; i++) {
    const ordinary = advanceTurn(state)
    const intervention = advanceWithOutlook(state, state.policy)
    expect(intervention).toEqual(ordinary)
    state = ordinary
  }
  expect(() => advanceWithOutlook(opening({ ...state.organization.config, transferHiring: 'linked' }).player,rule(100))).toThrow()
})

it('changes who is at risk and first in line, without changing any employee in the roster', () => {
  const { player } = company()
  const before = structuredClone(player)
  const a = preview(player,100), b = preview(player,0)
  expect(a.candidates[0]!.person.abilities.contributor).toEqual(Math.max(...a.candidates.map(c => c.person.abilities.contributor)))
  expect(b.candidates[0]!.person.abilities.manager).toEqual(Math.max(...b.candidates.map(c => c.person.abilities.manager)))
  expect(a.exposed.map(c => c.person.id)).not.toEqual(b.exposed.map(c => c.person.id))
  expect(player).toEqual(before)
  expect(preview(opening(channelConfig(0,0,3)).player,0).exposed).toEqual([])
})

it('removes the outlook effect without mobility and both effects with identical abilities', () => {
  const closed = opening(channelConfig(0,0,3)).player
  expect(period(closed,0,100).organization).toEqual(period(closed,0,0).organization)
  const identical = opening(channelConfig(3,.15,3)).player
  expect(period(identical,0).totals).toEqual(period(identical,100).totals)
})

it('separates a local decision from a fixed strategy and replays both public paths', async () => {
  const first = await playRound(company(),0)
  expect(first.player.totals).toEqual(first.fixed[2]!.totals)
  const second = await playRound(first,100)
  expect(second.player.turn).toBe(16)
  expect(second.alternate.totals).toEqual(second.fixed[2]!.totals)
  expect(second.player.totals).not.toEqual(second.fixed[0]!.totals)
  expect(second.player.reports.slice(0,8)).toEqual(second.alternate.reports.slice(0,8))
  const { total, selection, outlook, interaction } = second.effects
  expect(total).toBeCloseTo(selection + outlook + interaction,8)
  expect(total).toBeCloseTo(second.player.totals.grossOutput - second.alternate.totals.grossOutput,8)
  const { a,b } = restoreSession(captureSession('test', second.player, second.alternate))
  expect(a.organization).toEqual(second.player.organization)
  expect(b.organization).toEqual(second.alternate.organization)
})

it('reproduces the fixed-policy benchmark on separate check seeds', () => {
  const config = channelConfig(0,.02,3)
  const row = replicate({ config, weights: [0,0,0,0,0] },1)
  expect(row.seed).not.toEqual(config.seed)
  expect(row.player).toEqual(row.fixed[2])
  expect(row.fixed[0]).not.toEqual(row.fixed[2])
})

it('uses all four cells in their correct order and counts paired draws', () => {
  expect(contrasts([5,2,8,9])).toEqual({ selection:3, outlook:-3, interaction:4, total:4 })
  const stats = summarize([-1,0,1])
  expect(stats.se).toBeCloseTo(1/Math.sqrt(3))
  expect(stats).toMatchObject({ mean:0, wins:1, losses:1, draws:1 })
})

it('replays all four ten-year study outcomes from the opening challenge market', () => {
  const file = readFileSync('research/peter-channels-2026-12/runs.jsonl.gz')
  const row = gunzipSync(file).toString().trim().split('\n').map(line => JSON.parse(line))
    .find(r => r.series === 0 && r.rate === .02 && r.replicate === 3)
  const { player } = company()
  for (const [i,[selection,outlook]] of ([[100,100],[100,0],[0,100],[0,0]] as const).entries()) {
    let state = player
    for (let round = 0; round < 5; round++) state = period(state,selection,outlook)
    expect(state.totals.grossOutput).toBeCloseTo(row.worlds[i].own,6)
    const rivals = state.rivals!.reduce((s,r) => s + r.simulation.totals.grossOutput,0)
    expect(rivals).toBeCloseTo(row.worlds[i].rivals,6)
    expect(state.reports.reduce((s,r) => s + r.highAbilityDepartures,0)).toBe(row.worlds[i].exits)
  }
})
