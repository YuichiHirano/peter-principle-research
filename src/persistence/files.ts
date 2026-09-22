import { MODEL_VERSION } from '../domain/organization'
import type { SimulationState } from '../domain/simulation'
import type { BranchPoint } from '../simulation/branch'
import { createOrganization } from '../simulation/initialize'
import { createSimulation } from '../simulation/month'
import { captureSession, checkVersion, restoreSession, SCHEMA_VERSION } from './session'
import { validateConditions } from './share'
import { keys, object, validatePolicy } from './validation'
export const MAX_FILE_BYTES = 8 * 1024 * 1024
export function checkpoint(state: SimulationState) { return { month: state.month, organization: state.organization, policy: state.policy, pendingHires: state.pendingHires, totals: state.totals } }
export function snapshotFile(name: string, a: SimulationState, b: SimulationState, branch?: BranchPoint) { return { kind: 'snapshot', schemaVersion: SCHEMA_VERSION, modelVersion: MODEL_VERSION, session: captureSession(name, a, b, branch), checkpoint: { a: checkpoint(a), b: checkpoint(b) } } }
// Validate every snapshot field against regenerated state; untrusted employee/seat references never enter the engine.
export function equivalent(actual: unknown, expected: unknown): boolean {
  if (typeof expected === 'number') return typeof actual === 'number' && Number.isFinite(actual) && Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected))
  if (expected === null || typeof expected !== 'object') return actual === expected
  if (Array.isArray(expected)) return Array.isArray(actual) && actual.length === expected.length && expected.every((v, i) => equivalent(actual[i], v))
  if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return false
  const target = expected as Record<string, unknown>, source = actual as Record<string, unknown>
  return Object.keys(target).length === Object.keys(source).length && Object.keys(target).every((k) => Object.hasOwn(source, k) && equivalent(source[k], target[k]))
}
function migrateCheckpoint(value: unknown) {
  const pair = object(value); keys(pair, ['a', 'b'])
  const migrate = (value: unknown) => {
    const data = object(value), totals = { ...object(data.totals) }, organization = object(data.organization)
    if (totals.trainingCost !== 0 || organization.modelVersion !== '1.0.0') throw new Error('旧版の中断状態の費用・モデル版が一致しません。')
    delete totals.trainingCost
    return { ...data, totals, policy: validatePolicy(data.policy, true), organization: { ...organization, modelVersion: MODEL_VERSION } }
  }
  return { a: migrate(pair.a), b: migrate(pair.b) }
}
export function importFile(text: string) {
  if (new TextEncoder().encode(text).length > MAX_FILE_BYTES) throw new Error('ファイルは8MiB以内にしてください。')
  const value = object(JSON.parse(text))
  if (value.kind === 'conditions') { const shared = validateConditions(value); const initial = createOrganization(shared.config); return { a: createSimulation(initial, shared.policyA), b: createSimulation(initial, shared.policyB), branch: undefined, name: '読み込んだ開始条件' } }
  keys(value, ['kind', 'schemaVersion', 'modelVersion', 'session', 'checkpoint']); checkVersion(value)
  if (value.kind !== 'snapshot') throw new Error('対応する開始条件または中断状態のJSONではありません。')
  if (object(value.session).modelVersion !== value.modelVersion) throw new Error('中断状態と再現ログのモデル版が一致しません。')
  const restored = restoreSession(value.session)
  const savedCheckpoint = value.modelVersion === '1.0.0' ? migrateCheckpoint(value.checkpoint) : value.checkpoint
  if (!equivalent(savedCheckpoint, { a: checkpoint(restored.a), b: checkpoint(restored.b) })) throw new Error('中断状態の値・社員・席・採用待ち・費用が再現ログと一致しません。')
  return restored
}
export function downloadText(filename: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
