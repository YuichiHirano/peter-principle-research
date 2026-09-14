import { describe, expect, it } from 'vitest'
import { advanceMonth, createSimulation } from '../../simulation/month'
import { playbackReducer, type Playback } from './playback'
const initial = (): Playback => ({ simulation: createSimulation(), running: false, speed: 1, limit: 120 })
describe('playback', () => {
  it('repeated play is idempotent and stale ticks after pause do not advance', () => {
    const playing = playbackReducer(initial(), { type: 'play' })
    expect(playbackReducer(playing, { type: 'play' })).toEqual(playing)
    expect(playbackReducer(playing, { type: 'step' })).toBe(playing)
    const paused = playbackReducer(playbackReducer(playing, { type: 'tick' }), { type: 'pause' })
    expect(paused.simulation.month).toBe(1)
    expect(playbackReducer(paused, { type: 'tick' })).toBe(paused)
  })
  it('speed changes preserve deterministic results and stop at 120 months', () => {
    let playback = playbackReducer(initial(), { type: 'play' })
    let manual = createSimulation()
    for (let month = 0; month < 120; month++) {
      playback = playbackReducer(playback, { type: 'speed', speed: month % 2 ? 12 : 4 })
      playback = playbackReducer(playback, { type: 'tick' })
      manual = advanceMonth(manual)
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
  for (let month = 0; month < 120; month++) playback = playbackReducer(playback, { type: 'step' })
  expect(playback.comparison).toEqual(playback.simulation)
  expect(playback.rivals).toHaveLength(5)
  expect(playback.rivals?.every((r) => r.simulation.month === 120 && r.history.length === 121)).toBe(true)
  expect(playback.rivals?.find((r) => r.id === 'merit')?.simulation.totals).toEqual(playback.simulation.totals)
  const reset = playbackReducer(playback, { type: 'reset' })
  expect(reset.simulation.month).toBe(0)
  expect(reset.comparison).toEqual(reset.simulation)
  expect(reset.rivals?.every((r) => r.simulation.month === 0 && r.history.length === 1)).toBe(true)
})
it('a 36-month horizon stops with the same prefix as a 240-month experiment', async () => {
  const { createOrganization } = await import('../../simulation/initialize')
  const short = createSimulation(createOrganization({ seed: 'horizon', correlation: .5, duration: 36, growthEnabled: true }))
  let playback = playbackReducer(initial(), { type: 'replace', simulation: short })
  let long = createSimulation(createOrganization({ ...short.organization.config, duration: 240 }))
  for (let month = 0; month < 36; month++) { playback = playbackReducer(playback, { type: 'step' }); long = advanceMonth(long) }
  expect(playback.limit).toBe(36)
  expect(playback.simulation.reports).toEqual(long.reports)
  expect(playbackReducer(playback, { type: 'step' })).toBe(playback)
  const resumed = playbackReducer(initial(), { type: 'replace', simulation: playback.simulation })
  expect(resumed.rivals).toEqual(playback.rivals)
})
