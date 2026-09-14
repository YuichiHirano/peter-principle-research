export function pearson(points: readonly { x: number; y: number }[]): number | null {
  if (points.length < 2) return null
  const mx = points.reduce((s, p) => s + p.x, 0) / points.length
  const my = points.reduce((s, p) => s + p.y, 0) / points.length
  let covariance = 0, vx = 0, vy = 0
  for (const p of points) { covariance += (p.x - mx) * (p.y - my); vx += (p.x - mx) ** 2; vy += (p.y - my) ** 2 }
  return vx > 0 && vy > 0 ? Math.max(-1, Math.min(1, covariance / Math.sqrt(vx * vy))) : null
}
