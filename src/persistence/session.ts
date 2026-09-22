import { MODEL_VERSION, type OrganizationConfig } from '../domain/organization'
import type { SimulationState } from '../domain/simulation'
import type { BranchPoint } from '../simulation/branch'
import { changePolicy } from '../simulation/branch'
import { createOrganization } from '../simulation/initialize'
import { advanceMonth, createSimulation, getPositions } from '../simulation/month'
import { integer, keys, object, validateConfig, validatePolicy } from './validation'
export const SCHEMA_VERSION = 1
export const MAX_SESSION_BYTES = 512 * 1024
export interface Recipe { month: number; timeline: SimulationState['policyTimeline'] }
export interface SavedSession { kind: 'session'; schemaVersion: number; modelVersion: string; name: string; config: OrganizationConfig; a: Recipe; b: Recipe; branch?: BranchPoint }
export function captureSession(name: string, a: SimulationState, b: SimulationState, branch?: BranchPoint): SavedSession {
  if (!name.trim() || name.length > 80) throw new Error('名前は1〜80文字で指定してください。')
  return { kind: 'session', schemaVersion: SCHEMA_VERSION, modelVersion: MODEL_VERSION, name: name.trim(), config: a.organization.config, a: { month: a.month, timeline: a.policyTimeline }, b: { month: b.month, timeline: b.policyTimeline }, ...(branch ? { branch } : {}) }
}
export function checkVersion(data: Record<string, unknown>) { if (data.schemaVersion !== SCHEMA_VERSION || ![MODEL_VERSION, '1.0.0'].includes(data.modelVersion as string)) throw new Error(`未対応のバージョンです。モデル${MODEL_VERSION}・形式${SCHEMA_VERSION}が必要です。`) }
function recipe(value: unknown, duration: number, legacy: boolean): Recipe {
  const data = object(value); keys(data, ['month', 'timeline'])
  if (!integer(data.month, 0, duration) || !Array.isArray(data.timeline) || !data.timeline.length || data.timeline.length > duration + 1) throw new Error('月数・制度履歴が不正です。')
  let last = -1
  const timeline = data.timeline.map((item, i) => { const entry = object(item); keys(entry, ['month', 'policy']); if (!integer(entry.month, 0, data.month as number) || entry.month <= last || (i === 0 && entry.month !== 0)) throw new Error('制度変更月の順序が不正です。'); last = entry.month; return { month: entry.month, policy: validatePolicy(entry.policy, legacy) } })
  return { month: data.month, timeline }
}
export function validateSession(value: unknown): SavedSession {
  const data = object(value); keys(data, ['kind', 'schemaVersion', 'modelVersion', 'name', 'config', 'a', 'b', 'branch']); checkVersion(data)
  if (data.kind !== 'session' || typeof data.name !== 'string' || !data.name.trim() || data.name.length > 80) throw new Error('保存形式または名前が不正です。')
  const config = validateConfig(data.config), a = recipe(data.a, config.duration ?? 120, data.modelVersion === '1.0.0'), b = recipe(data.b, config.duration ?? 120, data.modelVersion === '1.0.0')
  if (a.month !== b.month) throw new Error('A/Bの月が一致しません。')
  let branch: BranchPoint | undefined
  if (data.branch !== undefined) { const raw = object(data.branch); keys(raw, ['month', 'netAtBranch', 'source']); if (!integer(raw.month, 0, a.month) || typeof raw.netAtBranch !== 'number' || !Number.isFinite(raw.netAtBranch) || !['A', 'B'].includes(raw.source as string)) throw new Error('分岐情報が不正です。'); branch = raw as unknown as BranchPoint }
  return { kind: 'session', schemaVersion: SCHEMA_VERSION, modelVersion: MODEL_VERSION, name: data.name, config, a, b, ...(branch ? { branch } : {}) }
}
export function replayRecipe(config: OrganizationConfig, log: Recipe): SimulationState {
  let state = createSimulation(createOrganization(config), log.timeline[0]!.policy)
  for (let month = 0; month <= log.month; month++) { const change = month ? log.timeline.find((entry) => entry.month === month) : undefined; if (change) state = changePolicy(state, change.policy); if (month < log.month) state = advanceMonth(state) }
  const positions = getPositions(state.organization), ids = positions.flatMap((p) => p.employeeId ? [p.employeeId] : [])
  if (new Set(ids).size !== ids.length || ids.length !== state.organization.employees.length || positions.some((p) => p.employeeId && !state.organization.employees.some((e) => e.id === p.employeeId && e.role === p.role && e.teamId === p.teamId)) || state.pendingHires.some((h) => !positions.some((p) => p.id === h.positionId && p.employeeId === null))) throw new Error('社員と席の参照が一致しません。')
  return state
}
export function restoreSession(value: unknown) {
  const session = validateSession(value), a = replayRecipe(session.config, session.a), b = replayRecipe(session.config, session.b)
  if (session.branch) {
    const month = session.branch.month
    const prefixA = a.reports.filter((r) => r.month <= month), prefixB = b.reports.filter((r) => r.month <= month)
    const baseline = prefixA.reduce((s, r) => s + r.netOutput, 0)
    if (JSON.stringify(prefixA) !== JSON.stringify(prefixB) || Math.abs(baseline - session.branch.netAtBranch) > 1e-7) throw new Error('分岐以前の記録または基準成果が一致しません。')
  }
  return { a, b, branch: session.branch, name: session.name }
}
export function parseSession(text: string) { if (new TextEncoder().encode(text).length > MAX_SESSION_BYTES) throw new Error('保存ログが512KiBを超えています。'); return validateSession(JSON.parse(text)) }
const PREFIX = 'peter-lab:session:'
export function saveLocal(storage: Storage, id: string, session: SavedSession) { const text = JSON.stringify(session); parseSession(text); storage.setItem(PREFIX + id, text) }
export function listLocal(storage: Storage) { return Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => !!k?.startsWith(PREFIX)).map((key) => { try { const session = parseSession(storage.getItem(key) ?? ''); return { key, name: session.name, month: session.a.month, error: '' } } catch (e) { return { key, name: '読み込めない保存', month: null, error: e instanceof Error ? e.message : '形式エラー' } } }) }
