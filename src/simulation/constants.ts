export const HIGH_ABILITY_THRESHOLD = 100 / (1 + Math.exp(-0.8416212335729143))
export const QUARTERLY_DEPARTURE_RATE = 1 - (1 - 0.06) ** (1 / 4)
export const quarterlyProbability = (annual: number) => 1 - (1 - annual) ** (1 / 4)
