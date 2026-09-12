import { useEffect, useRef, useState } from 'react'
import { CsvExport } from '../results/CsvExport'
import { batchExport } from '../../persistence/csv'
import { BatchStatistics } from '../results/BatchStatistics'
import type { BatchMessage, Experiment, PairResult } from '../../simulation/batch'
export function BatchPanel({ experiment, onReplay }: { experiment: Experiment; onReplay: (experiment: Experiment, row: PairResult) => void }) {
  const [replayStatus, setReplayStatus] = useState('')
  const [replaying, setReplaying] = useState(false)
  function replay(source: Experiment, row: PairResult) { setReplaying(true); setReplayStatus('社員の詳細履歴を再計算中…'); window.setTimeout(() => { try { onReplay(source, row); setReplayStatus(`${row.index + 1}組目を通常画面に開きました。最終指標の一致を確認済み。`) } catch (e) { setReplayStatus(e instanceof Error ? e.message : '再実行に失敗しました。') } finally { setReplaying(false) } }, 0) }
  const [count, setCount] = useState<10 | 30 | 100>(10)
  const [result, setResult] = useState<{ experiment: Experiment; planned: number; rows: PairResult[]; elapsed: number } | null>(null)
  const [status, setStatus] = useState('未実行')
  const [running, setRunning] = useState(false)
  const worker = useRef<Worker | null>(null)
  const generation = useRef(0)
  useEffect(() => () => { generation.current++; worker.current?.terminate() }, [])
  function cancel() { generation.current++; worker.current?.terminate(); worker.current = null; setRunning(false); setStatus('中断 — 完了した組だけを保持') }
  function start() {
    worker.current?.terminate()
    const id = ++generation.current
    const snapshot = structuredClone(experiment)
    setResult({ experiment: snapshot, planned: count, rows: [], elapsed: 0 }); setStatus('計算中'); setRunning(true)
    try {
      const task = new Worker(new URL('../../simulation/batch.worker.ts', import.meta.url), { type: 'module' }); worker.current = task
      task.onmessage = ({ data }: MessageEvent<BatchMessage>) => {
        if (generation.current !== data.id) return
        setResult((old) => old ? { ...old, elapsed: data.elapsedMs, rows: data.row ? [...old.rows, data.row] : old.rows } : old)
        if (data.done || data.error) { task.terminate(); worker.current = null; setRunning(false); setStatus(data.error ?? '完了') }
      }
      task.onerror = () => { if (generation.current === id) { task.terminate(); worker.current = null; setRunning(false); setStatus('計算に失敗しました。再実行できます。') } }
      task.postMessage({ id, experiment: snapshot, count })
    } catch { setRunning(false); setStatus('この環境ではWorkerを起動できませんでした。') }
  }
  return <details className="research-panel" id="batch-experiment"><summary>偶然を超えて確かめる — 一括実験</summary><p className="help-text">現在適用中の初期条件とA/B制度で、異なる社員構成の会社を比較します。各組のA/Bは共通シード、0月から{experiment.config.duration ?? 120}か月です。分岐元の社員状態は使用しません。</p><div className="research-controls"><label>比較する会社の組数<select value={count} onChange={(e) => setCount(Number(e.target.value) as 10 | 30 | 100)} disabled={running}>{[10, 30, 100].map((n) => <option key={n} value={n}>{n}組</option>)}</select></label><button onClick={start} disabled={running}>一括実験を開始</button><button onClick={cancel} disabled={!running}>一括実験を中断</button></div><p role="status">{status} · {result?.rows.length ?? 0} / {result?.planned ?? count}組 · {((result?.elapsed ?? 0) / 1000).toFixed(1)}秒</p><p role="status">{replayStatus}</p><progress aria-label="一括実験の進捗" max={result?.planned ?? count} value={result?.rows.length ?? 0} />{result && <><BatchStatistics rows={result.rows} planned={result.planned} /><CsvExport label="一括CSV" disabled={!result.rows.length} makeBundle={(name, id) => batchExport(result.experiment, result.rows, result.planned, name, id)} /><p className="help-text">この結果の元シード：{result.experiment.config.seed} · {result.experiment.config.duration ?? 120}か月。以降の画面設定の変更は既存結果へ反映しません。</p><div className="decision-table" tabIndex={0}><table><caption>完了した組の最終値</caption><thead><tr><th>組 / シード</th><th>詳しく見る</th><th>A 累積純成果</th><th>B 累積純成果</th><th>B − A</th><th>A / B 満足度</th><th>A / B 高能力者転職率 %</th></tr></thead><tbody>{result.rows.map((r) => <tr key={r.index}><td>{r.index + 1} · {r.seed}</td><td><button disabled={replaying} onClick={() => replay(result.experiment, r)}>{r.index + 1}組目を再現</button></td><td>{r.a.net.toFixed(1)}</td><td>{r.b.net.toFixed(1)}</td><td>{(r.b.net - r.a.net).toFixed(1)}</td><td>{r.a.satisfaction?.toFixed(1) ?? '—'} / {r.b.satisfaction?.toFixed(1) ?? '—'}</td><td>{r.a.highRate?.toFixed(2) ?? '—'} / {r.b.highRate?.toFixed(2) ?? '—'}</td></tr>)}</tbody></table></div></>}</details>
}
