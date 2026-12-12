import { lazy, Suspense, useMemo, useState } from 'react'
import { ArrowRight, ChartSpline, Flag, RotateCcw } from 'lucide-react'
import type { SimulationState } from '../../domain/simulation'
import { channelConfig, MOBILITY, REPLICATES, SERIES } from '../../simulation/channels'
import { opening, playRound, ROUNDS, title, type Round } from './engine'
import { Decision } from './Decision'
import { Review, signed } from './Review'
import './challenge.css'

const Evidence = lazy(() => import('./Evidence').then(module => ({default: module.Evidence})))

export function Challenge({ inspect }: { inspect: (a: SimulationState, b: SimulationState) => void }) {
  const [series,setSeries] = useState(0)
  const [rate,setRate] = useState(.02)
  const [replicate,setReplicate] = useState(3)
  const [rounds,setRounds] = useState<Round[]>([])
  const [review,setReview] = useState(false)
  const [weight,setWeight] = useState(50)
  const [busy,setBusy] = useState(false)
  const [evidence,setEvidence] = useState(false)
  const [error,setError] = useState(false)
  const start = useMemo(() => opening(channelConfig(series, rate, replicate)), [series, rate, replicate])
  const run = rounds.at(-1) ?? start
  const current = rounds.length - Number(review)
  function top() { window.scrollTo({ top: 0 }) }
  function reset() { setRounds([]); setReview(false); setWeight(50); setError(false); top() }
  async function commit() {
    if (busy) return
    setBusy(true); setError(false)
    const pause = () => new Promise<void>(resolve => setTimeout(resolve, 16))
    try {
      await pause()
      const result = await playRound(run, weight, pause)
      setRounds([...rounds, result]); setReview(true); top()
    } catch { setError(true) } finally { setBusy(false) }
  }
  function undo() {
    setWeight(rounds.at(-1)!.weight); setReview(false); setRounds(rounds.slice(0,-1)); top()
  }
  return <div className="challenge">
    <div className="ch-line ch-heading">
      <h1>昇進会議</h1>
      <div className="ch-tabs">
        <button disabled={busy} aria-pressed={!evidence} onClick={() => setEvidence(false)}><Flag size={15}/>10年に挑戦</button>
        <button disabled={busy} aria-pressed={evidence} onClick={() => setEvidence(true)}><ChartSpline size={16}/>研究結果</button>
      </div>
    </div>
    {evidence ? <Suspense fallback={<p role="status">研究結果を読み込み中…</p>}><Evidence series={series} rate={rate} replicate={replicate} playing={rounds.length > 0} onStart={(s,r,seed) => {
      setSeries(s); setRate(r); setReplicate(seed); reset(); setEvidence(false)
    }}/></Suspense> : <>
      <section className="ch-brief">
        <div><span className="ch-overline">経営チャレンジ　/　全5回</span>
          <h2>エースを昇進させるか、現場に残すか。</h2>
          <p>2年ごとに制度を選び、10年間の累積成果で現職重視・折半・適性重視の3つの固定策を超えよう。社員も制度を見て転職先を選びます。</p>
        </div>
        <ol>{Array.from({ length: ROUNDS }, (_,i) => <li key={i} className={i === current ? 'current' : rounds[i] ? 'past' : ''}>
          <b>{2*i+1}–{2*i+2}年</b><span>{rounds[i] ? title(rounds[i]!.weight) : i === current ? '選択中' : '未定'}</span>
        </li>)}</ol>
      </section>
      <div className="ch-settings">
        <label>転職検討率 / 四半期<select value={rate} disabled={!!rounds.length || busy} onChange={e => setRate(Number(e.target.value))}>
          {MOBILITY.map(m => <option key={m} value={m}>{m*100}%</option>)}
        </select></label>
        <label>見込み・能力相関<select value={series} disabled={!!rounds.length || busy} onChange={e => setSeries(Number(e.target.value))}>
          {SERIES.slice(0,3).map((s,i) => <option key={i} value={i}>{s.label}</option>)}
        </select></label>
        <label>市場シード<select value={replicate} disabled={!!rounds.length || busy} onChange={e => setReplicate(Number(e.target.value))}>
          {Array.from({ length: REPLICATES }, (_,i) => <option key={i} value={i+1}>#{i+1}</option>)}
        </select></label>
        {rounds.length > 0 && <button className="ch-link" disabled={busy} onClick={reset}><RotateCcw size={14}/>最初から</button>}
      </div>
      {error && <p role="alert">計算できませんでした。直前の市場を維持しています。</p>}
      {review ? <Review rounds={rounds} next={rounds.length === ROUNDS ? reset : () => { setReview(false); top() }} undo={undo} inspect={inspect}/> :
        <Decision state={run.player} weight={weight} choose={setWeight} commit={commit} busy={busy}/>}
      {!!rounds.length && <div className="round-log">
        <h3>これまでの判断</h3>
        {rounds.map((r,i) => <div key={i}><b>{i*2+1}–{i*2+2}年</b><span>{title(r.weight)}</span><span>対 {title(r.other)}　{signed(r.effects.total)} pt</span><span>昇進 {r.actual.promotions.length}人</span></div>)}
      </div>}
      <button className="ch-research" disabled={busy} onClick={() => { setEvidence(true); top() }}>
        <ChartSpline size={23}/>自社の成果が落ちても、業界全体は伸びる？　64シードの結果を見る<ArrowRight size={16}/>
      </button>
      <p>自由実験とは独立した5社市場です。離職・採用は標準設定で、評価誤差と仕事の運はゼロ。画面を移動しても挑戦は続きます。再読み込みで初期化されます。</p>
    </>}
  </div>
}
