import { describe, expect, it } from 'vitest'
import { advanceTurn, createSimulation } from '../../simulation/turn'
import { playbackReducer, type Playback } from './playback'
const initial = (): Playback => ({ simulation: createSimulation(), running: false, speed: 1, limit: 40 })
describe('playback', () => {
  it('repeated play is idempotent and stale ticks after pause do not advance', () => {
    const playing = playbackReducer(initial(), { type: 'play' })
    expect(playbackReducer(playing, { type: 'play' })).toEqual(playing)
    expect(playbackReducer(playing, { type: 'step' })).toBe(playing)
    const paused = playbackReducer(playbackReducer(playing, { type: 'tick' }), { type: 'pause' })
    expect(paused.simulation.turn).toBe(1)
    expect(playbackReducer(paused, { type: 'tick' })).toBe(paused)
  })
  it('speed changes preserve deterministic results and stop at 40 turns', () => {
    let playback = playbackReducer(initial(), { type: 'play' })
    let manual = createSimulation()
    for (let turn = 0; turn < 40; turn++) {
      playback = playbackReducer(playback, { type: 'speed', speed: turn % 2 ? 12 : 4 })
      playback = playbackReducer(playback, { type: 'tick' })
      manual = advanceTurn(manual)
    }
    expect(playback.simulation).toEqual(manual)
    expect(playback.running).toBe(false)
    expect(playbackReducer(playback, { type: 'step' })).toBe(playback)
    expect(playbackReducer(playback, { type: 'play' }).running).toBe(false)
    const reset = playbackReducer(playback, { type: 'reset' })
    expect(reset.simulation).toEqual(createSimulation())
    expect(reset.running).toBe(false)
  })
})
it('paired companies advance and reset together; identical policies agree', () => {
  let playback: Playback = { ...initial(), comparison: createSimulation() }
  for (let turn = 0; turn < 40; turn++) playback = playbackReducer(playback, { type: 'step' })
  expect(playback.comparison).toEqual(playback.simulation)
  expect(playback.simulation.rivals).toHaveLength(4)
  expect(playback.simulation.rivals?.every((r) => r.simulation.turn === 40 && r.history.length === 41)).toBe(true)
  const reset = playbackReducer(playback, { type: 'reset' })
  expect(reset.simulation.turn).toBe(0)
  expect(reset.comparison).toEqual(reset.simulation)
  expect(reset.simulation.rivals?.every((r) => r.simulation.turn === 0 && r.history.length === 1)).toBe(true)
})
it('a 12-turn horizon stops with the same prefix as a 80-turn experiment', async () => {
  const { createOrganization } = await import('../../simulation/initialize')
  const short = createSimulation(createOrganization({ seed: 'horizon', correlation: .5, duration: 12 }))
  let playback = playbackReducer(initial(), { type: 'replace', simulation: short })
  let long = createSimulation(createOrganization({ ...short.organization.config, duration: 80 }))
  for (let turn = 0; turn < 12; turn++) { playback = playbackReducer(playback, { type: 'step' }); long = advanceTurn(long) }
  expect(playback.limit).toBe(12)
  expect(playback.simulation.reports).toEqual(long.reports)
  expect(playbackReducer(playback, { type: 'step' })).toBe(playback)
  const resumed = playbackReducer(initial(), { type: 'replace', simulation: playback.simulation })
  expect(resumed.simulation.rivals).toEqual(playback.simulation.rivals)
})
