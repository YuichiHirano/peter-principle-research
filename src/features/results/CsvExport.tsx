import { useState } from 'react'
import type { ExportBundle } from '../../persistence/csv'
import { downloadText } from '../../persistence/files'
export function CsvExport({ label, disabled, makeBundle }: { label: string; disabled?: boolean; makeBundle: (name: string, id: string) => ExportBundle }) {
  const [name, setName] = useState('組織の比較'), [bundle, setBundle] = useState<ExportBundle | null>(null), [error, setError] = useState('')
  return <div className="csv-export"><div className="research-controls"><label>{label}の実験名<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label><button disabled={disabled} onClick={() => { try { const result = makeBundle(name, crypto.randomUUID()); setBundle(result); downloadText(`peter-${result.id}.csv`, result.csv, 'text/csv;charset=utf-8'); setError('') } catch (e) { setError(e instanceof Error ? e.message : 'CSVを出力できません。') } }}>{label}を保存</button></div>{bundle && <p className="help-text">CSVを作成しました。<button onClick={() => downloadText(`peter-${bundle.id}-metadata.json`, JSON.stringify(bundle.metadata, null, 2))}>同じ出力の条件・列定義JSONを保存</button><br />実験ID {bundle.id}。このメタデータはCSV作成時点の条件です。</p>}<p role="alert">{error}</p></div>
}
