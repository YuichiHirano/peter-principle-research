import { MODEL_VERSION } from '../domain/organization'
import type { Experiment } from '../simulation/batch'
import { checkVersion, SCHEMA_VERSION } from './session'
import { keys, object, validateConfig, validatePolicy } from './validation'
export const MAX_URL_LENGTH = 8000
export interface Conditions extends Experiment { kind: 'conditions'; schemaVersion: number; modelVersion: string }
export function conditions(experiment: Experiment): Conditions { return { kind: 'conditions', schemaVersion: SCHEMA_VERSION, modelVersion: MODEL_VERSION, ...experiment } }
export function validateConditions(value: unknown): Conditions {
  const data = object(value); keys(data, ['kind', 'schemaVersion', 'modelVersion', 'config', 'policyA', 'policyB']); checkVersion(data)
  if (data.kind !== 'conditions') throw new Error('開始条件の形式が不正です。')
  return conditions({ config: validateConfig(data.config), policyA: validatePolicy(data.policyA, data.modelVersion === '1.0.0'), policyB: validatePolicy(data.policyB, data.modelVersion === '1.0.0') })
}
export function shareUrl(base: string, value: Conditions): string {
  const url = new URL(base); url.hash = 'experiment=' + encodeURIComponent(JSON.stringify(validateConditions(value)))
  if (url.href.length > MAX_URL_LENGTH) throw new Error('共有URLが8000文字を超えます。切り詰めずJSONファイルで共有してください。')
  return url.href
}
export function readShareHash(hash: string): Conditions | null {
  if (!hash.startsWith('#experiment=')) return null
  if (hash.length > MAX_URL_LENGTH) throw new Error('共有URLが長すぎます。JSONファイルを使用してください。')
  try { return validateConditions(JSON.parse(decodeURIComponent(hash.slice('#experiment='.length)))) } catch (e) { if (e instanceof URIError || e instanceof SyntaxError) throw new Error('共有URLの文字形式が不正です。'); throw e }
}
