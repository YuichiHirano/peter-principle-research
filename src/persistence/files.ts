import { MODEL_VERSION, type Organization } from '../domain/organization'
import type { SimulationState } from '../domain/simulation'
import type { BranchPoint } from '../simulation/branch'
import { keyedUniform } from '../simulation/random'
import { createOrganization } from '../simulation/initialize'
import { createSimulation } from '../simulation/turn'
import { captureSession, checkVersion, restoreSession, SCHEMA_VERSION } from './session'
import { validateConditions } from './share'
import { keys, object } from './validation'
export const MAX_FILE_BYTES = 8 * 1024 * 1024
// Older v3 checkpoints include generated names. Recreate those names only
// for exact validation, then return the normal replay with numbered labels.
const FAMILY_NAMES = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田']
const GIVEN_NAMES = ['葵', '悠', '陽菜', '蓮', '美月', '湊', '結衣', '樹', '紬', '律', '楓', '晴']

function legacyOrganization(organization: Organization): Organization {
  const employees = organization.employees.map(person => {
    const localId = person.id.split(':').at(-1)!
    const hire = /^H(\d+)-(.+)$/.exec(localId)
    const index = hire
      ? Math.floor(keyedUniform(organization.config.seed, 'hire-name', Number(hire[1]), hire[2]!) * 144)
      : Number(localId.slice(1)) - 1
    const name = `${FAMILY_NAMES[index % FAMILY_NAMES.length]} ${GIVEN_NAMES[Math.floor(index / FAMILY_NAMES.length) % GIVEN_NAMES.length]}`
    return { ...person, name }
  })
  return { ...organization, employees }
}

export function checkpoint(state: SimulationState, legacy = false): unknown {
  return {
    companyId: state.companyId,
    rivals: state.rivals?.map(r => ({ id: r.id, simulation: checkpoint(r.simulation, legacy) })) ?? [],
    turn: state.turn,
    organization: legacy ? legacyOrganization(state.organization) : state.organization,
    policy: state.policy,
    pendingHires: state.pendingHires,
    totals: state.totals,
  }
}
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
export function importFile(text: string) {
  if (new TextEncoder().encode(text).length > MAX_FILE_BYTES) throw new Error('ファイルは8MiB以内にしてください。')
  const value = object(JSON.parse(text))
  if (value.kind === 'conditions') { const shared = validateConditions(value); const initial = createOrganization(shared.config); return { a: createSimulation(initial, shared.policyA), b: createSimulation(initial, shared.policyB), branch: undefined, name: '読み込んだ開始条件' } }
  keys(value, ['kind', 'schemaVersion', 'modelVersion', 'session', 'checkpoint']); checkVersion(value)
  if (value.kind !== 'snapshot') throw new Error('対応する開始条件または中断状態のJSONではありません。')
  if (object(value.session).modelVersion !== value.modelVersion) throw new Error('中断状態と再現ログのモデル版が一致しません。')
  const restored = restoreSession(value.session)
  const savedCheckpoint = value.checkpoint
  const matches = (legacy: boolean) => equivalent(savedCheckpoint, {
    a: checkpoint(restored.a, legacy), b: checkpoint(restored.b, legacy),
  })
  if (!matches(false) && !matches(true)) throw new Error('中断状態の値・社員・席・採用待ち・他社が再現ログと一致しません。')
  return restored
}
export function downloadText(filename: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; document.body.appendChild(anchor); anchor.click(); anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
