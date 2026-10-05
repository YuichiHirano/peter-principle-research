import { MODEL_VERSION, type OrganizationConfig } from '../domain/organization'
import type { SimulationState } from '../domain/simulation'
import type { BranchPoint } from '../simulation/branch'
import { changePolicy } from '../simulation/branch'
import { createOrganization } from '../simulation/initialize'
import { advanceTurn, createSimulation, getPositions } from '../simulation/turn'
import { integer, keys, object, validateConfig, validatePolicy } from './validation'
export const SCHEMA_VERSION = 3
export const MAX_SESSION_BYTES = 512 * 1024
export interface Recipe { turn: number; timeline: SimulationState['policyTimeline'] }
export interface SavedSession { kind: 'session'; schemaVersion: number; modelVersion: string; name: string; config: OrganizationConfig; a: Recipe; b: Recipe; branch?: BranchPoint }
export function captureSession(name: string, a: SimulationState, b: SimulationState, branch?: BranchPoint): SavedSession {
  if (!name.trim() || name.length > 80) throw new Error('名前は1〜80文字で指定してください。')
  return { kind: 'session', schemaVersion: SCHEMA_VERSION, modelVersion: MODEL_VERSION, name: name.trim(), config: a.organization.config, a: { turn: a.turn, timeline: a.policyTimeline }, b: { turn: b.turn, timeline: b.policyTimeline }, ...(branch ? { branch } : {}) }
}
export function checkVersion(data: Record<string, unknown>) { if (data.schemaVersion !== SCHEMA_VERSION || data.modelVersion !== MODEL_VERSION) throw new Error(`未対応のバージョンです。四半期モデル${MODEL_VERSION}・形式${SCHEMA_VERSION}が必要です。旧月次モデルの時間・確率をそのまま読み替えることはできません。`) }
function recipe(value: unknown, duration: number): Recipe {
  const data = object(value); keys(data, ['turn', 'timeline'])
  if (!integer(data.turn, 0, duration) || !Array.isArray(data.timeline) || !data.timeline.length || data.timeline.length > duration + 1) throw new Error('ターン数・制度履歴が不正です。')
  let last = -1
  const timeline = data.timeline.map((item, i) => { const entry = object(item); keys(entry, ['turn', 'policy']); if (!integer(entry.turn, 0, data.turn as number) || entry.turn <= last || (i === 0 && entry.turn !== 0)) throw new Error('制度変更ターンの順序が不正です。'); last = entry.turn; return { turn: entry.turn, policy: validatePolicy(entry.policy) } })
  return { turn: data.turn, timeline }
}
export function validateSession(value: unknown): SavedSession {
  const data = object(value); keys(data, ['kind', 'schemaVersion', 'modelVersion', 'name', 'config', 'a', 'b', 'branch']); checkVersion(data)
  if (data.kind !== 'session' || typeof data.name !== 'string' || !data.name.trim() || data.name.length > 80) throw new Error('保存形式または名前が不正です。')
  const config = validateConfig(data.config), a = recipe(data.a, config.duration ?? 40), b = recipe(data.b, config.duration ?? 40)
  if (a.turn !== b.turn) throw new Error('A/Bのターンが一致しません。')
  let branch: BranchPoint | undefined
  if (data.branch !== undefined) { const raw = object(data.branch); keys(raw, ['turn', 'outputAtBranch', 'source']); if (!integer(raw.turn, 0, a.turn) || typeof raw.outputAtBranch !== 'number' || !Number.isFinite(raw.outputAtBranch) || !['A', 'B'].includes(raw.source as string)) throw new Error('分岐情報が不正です。'); branch = raw as unknown as BranchPoint }
  return { kind: 'session', schemaVersion: SCHEMA_VERSION, modelVersion: MODEL_VERSION, name: data.name, config, a, b, ...(branch ? { branch } : {}) }
}
export function replayRecipe(config: OrganizationConfig, log: Recipe): SimulationState {
  let state = createSimulation(createOrganization(config), log.timeline[0]!.policy)
  for (let turn = 0; turn <= log.turn; turn++) { const change = turn ? log.timeline.find((entry) => entry.turn === turn) : undefined; if (change) state = changePolicy(state, change.policy); if (turn < log.turn) state = advanceTurn(state) }
  const positions = getPositions(state.organization), ids = positions.flatMap((p) => p.employeeId ? [p.employeeId] : [])
  if (new Set(ids).size !== ids.length || ids.length !== state.organization.employees.length || positions.some((p) => p.employeeId && !state.organization.employees.some((e) => e.id === p.employeeId && e.role === p.role && e.teamId === p.teamId)) || state.pendingHires.some((h) => !positions.some((p) => p.id === h.positionId && p.employeeId === null))) throw new Error('社員と席の参照が一致しません。')
  return state
}
export function restoreSession(value: unknown) {
  const session = validateSession(value), a = replayRecipe(session.config, session.a), b = replayRecipe(session.config, session.b)
  if (session.branch) {
    const turn = session.branch.turn
    const prefixA = a.reports.filter((r) => r.turn <= turn), prefixB = b.reports.filter((r) => r.turn <= turn)
    const baseline = prefixA.reduce((s, r) => s + r.grossOutput, 0)
    if (JSON.stringify(prefixA) !== JSON.stringify(prefixB) || Math.abs(baseline - session.branch.outputAtBranch) > 1e-7) throw new Error('分岐以前の記録または基準成果が一致しません。')
  }
  return { a, b, branch: session.branch, name: session.name }
}
export function parseSession(text: string) { if (new TextEncoder().encode(text).length > MAX_SESSION_BYTES) throw new Error('保存ログが512KiBを超えています。'); return validateSession(JSON.parse(text)) }
const PREFIX = 'peter-lab:session:'
export function saveLocal(storage: Storage, id: string, session: SavedSession) { const text = JSON.stringify(session); parseSession(text); storage.setItem(PREFIX + id, text) }
export function listLocal(storage: Storage) { return Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => !!k?.startsWith(PREFIX)).map((key) => { try { const session = parseSession(storage.getItem(key) ?? ''); return { key, name: session.name, turn: session.a.turn, error: '' } } catch (e) { return { key, name: '読み込めない保存', turn: null, error: e instanceof Error ? e.message : '形式エラー' } } }) }
