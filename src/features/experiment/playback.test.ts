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
  const reset = playbackReducer(playback, { type: 'reset' })
  expect(reset.simulation.month).toBe(0)
  expect(reset.comparison).toEqual(reset.simulation)
})
