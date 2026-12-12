import { useEffect, useRef, useState } from 'react'
import { Download, Repeat2 } from 'lucide-react'
import { summarize } from '../../simulation/channels'
import { downloadText } from '../../persistence/files'
import { ANCHORS, title } from './engine'
import { CHECKS, type Schedule, type Trial } from './replication'

export function Replication({ schedule }: { schedule: Schedule }) {
  const worker = useRef<Worker | null>(null)
  const [rows,setRows] = useState<Trial[]>([])
  const [status,setStatus] = useState<'ready'|'running'|'error'|'done'>('ready')
  useEffect(() => () => { worker.current?.terminate(); worker.current = null }, [])
  function end(state: typeof status) {
    worker.current?.terminate()
    worker.current = null
    setStatus(state)
  }
  function start() {
    setRows([]); setStatus('running')
    try {
      const job = new Worker(new URL('./replication.worker.ts', import.meta.url), { type:'module' })
      worker.current = job
      let count = 0
      job.onmessage = ({data}: MessageEvent<Trial>) => {
        if (worker.current !== job) return
        setRows(old => [...old,data])
        if (++count === CHECKS) end('done')
      }
      job.onerror = () => { if (worker.current === job) end('error') }
      job.postMessage(schedule)
    } catch { end('error') }
  }
  return <section className="replication">
    <div className="ch-line">
      <h3>同じ順番で、別の会社でも勝てるか？</h3>
      {status === 'running' ? <button className="ch-link" onClick={() => end('ready')}>中断</button> :
        status === 'done' ? <button className="ch-link" onClick={() => downloadText('peter-schedule.json', JSON.stringify({ schedule, fixedWeights:ANCHORS, rows },null,2))}><Download size={15}/>試行データ</button> :
        <button className="ch-link" onClick={start}><Repeat2 size={16}/>別の16シードで検証</button>}
    </div>
    <p>現職の重み {schedule.weights.join(' → ')}% を再現します。社員を見て判断を変える能力は評価しません。検証用の16シードは研究・ゲームと別で、再挑戦しても共通です。</p>
    {status === 'running' && <div role="status"><progress value={rows.length} max={CHECKS}/> {rows.length} / {CHECKS} 市場を比較中</div>}
    {status === 'error' && <p role="alert">検証を完了できませんでした。もう一度実行できます。</p>}
    {status === 'done' && <>
      <h3>3つすべてを超えた市場　{rows.filter(r => r.player > Math.max(...r.fixed) + 1e-8).length} / {CHECKS}</h3>
      {ANCHORS.map((w,i) => {
        const s = summarize(rows.map(r => r.player - r.fixed[i]!))
        return <div key={w} className="ch-line"><b>対 {title(w)}固定</b>
          <span>平均差 {s.mean.toFixed(1)} pt　標準誤差 {s.se.toFixed(1)} pt</span>
          <span>{s.wins}勝 {s.losses}敗 {s.draws}分</span>
        </div>
      })}
    </>}
  </section>
}
