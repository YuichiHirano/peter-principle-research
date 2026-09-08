/** Each value is independent of call order; purpose keys partition random draws. */
export function keyedUniform(seed: string, ...keys: readonly (string | number)[]): number {
  const input = JSON.stringify([seed, ...keys])
  let hash = 0x811c9dc5
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }

  let value = (hash + 0x6d2b79f5) | 0
  value = Math.imul(value ^ (value >>> 15), value | 1)
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
  return (((value ^ (value >>> 14)) >>> 0) + 0.5) / 4_294_967_296
}

export function keyedNormal(seed: string, ...keys: readonly (string | number)[]): number {
  const u = keyedUniform(seed, ...keys, 'radius')
  const v = keyedUniform(seed, ...keys, 'angle')
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
