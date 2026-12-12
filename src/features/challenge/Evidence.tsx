import { useState } from 'react'
import { ArrowRight, ChevronDown, Download } from 'lucide-react'
import { REPLICATES, SERIES, type summarize } from '../../simulation/channels'
import { downloadText } from '../../persistence/files'
import { Markets } from './Markets'
import { Breakdown, signed } from './Review'
import summary from '../../../research/peter-channels-2026-12/summary.json'

const labels = { own: '自社の成果', market: '業界全体の成果', rivals: '他4社の成果', exits: '自社の上位層の転出' }
type Metric = keyof typeof labels
type Stats = ReturnType<typeof summarize>
type Cell = { series: number; rate: number } & Record<Metric, Record<'selection'|'outlook'|'interaction'|'total',Stats>>

function EffectPlot({ cells, rate, metric, select }: {
  cells: Cell[]; rate: number; metric: Metric; select: (rate: number) => void
}) {
  const values = cells.map(c => c[metric].total)
  const lo = Math.floor(Math.min(0, ...values.map(v => v.low)))
  const hi = Math.ceil(Math.max(1, ...values.map(v => v.high)))
  const y = (v: number) => 25 + 180 * (hi - v) / (hi - lo)
  const x = (i: number) => 70 + i * 65
  return <div>
    <svg className="evidence-chart" viewBox="0 0 497 224" role="img" aria-label="転職検討率ごとの平均差と95%区間。下のボタンで各点の数値を確認できます。">
      <rect x={x(cells.findIndex(c => c.rate === rate))-30} y="8" width="60" height="209" rx="7" fill="#ecf4e7"/>
      {[...new Set([hi,0,lo])].map(v => <g key={v}>
        <text x="31" y={y(v)+4} textAnchor="end">{v}</text>
        <path d={`M38 ${y(v)}H491`} stroke={v ? '#ccd9d1' : '#698878'} strokeDasharray={v ? '4 5' : ''}/>
      </g>)}
      <polyline points={values.map((v,i) => x(i)+','+y(v.mean)).join(' ')} stroke="#87a298" strokeWidth="2" fill="none"/>
      {values.map((v,i) => <g key={i} onClick={() => select(cells[i]!.rate)} style={{cursor:'pointer'}}>
        <rect x={x(i)-31} y="0" width="62" height="224" fill="transparent"/>
        <path d={`M${x(i)} ${y(v.low)}V${y(v.high)}m-6 0h12M${x(i)-6} ${y(v.low)}h12`} stroke="#284d40" strokeWidth="1.8"/>
        <circle cx={x(i)} cy={y(v.mean)} r="4" fill={v.mean < 0 ? '#b35127' : '#27674d'}/>
        <text x={x(i)} y={y(v.high)-10} textAnchor="middle">{signed(v.mean,1)}</text>
      </g>)}
    </svg>
    <div className="plot-choices">{cells.map(c => <button key={c.rate} aria-pressed={c.rate === rate} onClick={() => select(c.rate)}>{c.rate*100}%</button>)}</div>
    <p>四半期の転職検討率（等間隔で表示） · 縦線は点ごとの近似95%区間</p>
  </div>
}

export function Evidence({ series, rate, replicate, playing, onStart }: {
  series: number; rate: number; replicate:number; playing: boolean; onStart: (series: number, rate: number, seed:number) => void
}) {
  const [seed,setSeed] = useState(replicate)
  const [group,setGroup] = useState(series)
  const [p,setP] = useState(rate)
  const [metric,setMetric] = useState<Metric>('own')
  const cells: Cell[] = summary.filter(c => c.series === group)
  const cell = cells.find(c => c.rate === p)!
  const { total, selection, outlook, interaction } = cell[metric]
  const unit = metric === 'exits' ? '人' : 'pt'
  const change = cells.findIndex((c,i) => i > 0 && c.own.total.mean * cells[i-1]!.own.total.mean < 0)
  return <section className="ch-paper evidence">
    <span className="ch-overline">5社 × 10年　/　5,632市場の比較</span>
    <h2>適性重視は、どこで現職重視に負けるのか。</h2>
    <p>同じ初期人員から、10年間ずっと適性重視の自社と現職重視の自社を比較。転職先の選び方と能力相関を変えて、逆転が残る条件を探ります。</p>
    <div className="evidence-options">
      <label>見込み・能力相関<select value={group} onChange={e => setGroup(Number(e.target.value))}>
        {SERIES.slice(0,3).map((s,i) => <option key={i} value={i}>{s.label}</option>)}
      </select></label>
      <label>比較指標<select value={metric} onChange={e => setMetric(e.target.value as Metric)}>
        {Object.entries(labels).map(([k,v]) => <option value={k} key={k}>{v}</option>)}
      </select></label>
    </div>
    <div className="evidence-columns">
      <div>
        <h3>{labels[metric]}　適性重視 − 現職重視（{unit}）</h3>
        <EffectPlot cells={cells} rate={p} select={setP} metric={metric}/>
      </div>
      <div className="estimate" aria-live="polite">
        <h3>検討率 {p*100}% での平均差</h3>
        <strong>{signed(total.mean,2)} <small>{unit}</small></strong>
        <p>95%区間 [{signed(total.low,2)}, {signed(total.high,2)}]　標準誤差 {total.se.toFixed(2)}<br/>正 {total.wins}　負 {total.losses}　同値 {total.draws}　/　{REPLICATES}シード</p>
        <Breakdown effects={{ total: total.mean, selection: selection.mean, outlook: outlook.mean, interaction: interaction.mean }} digits={2}/>
        <p>現職重視を出発点に、社内での選抜だけ、転職判断に使う自社基準だけを変えた差と、両方変えたときの追加分です。</p>
      </div>
    </div>
    <div className="evidence-caption">
      <h3>{change > 0 ? `自社の平均成果差は検討率${cells[change-1]!.rate*100}%と${cells[change]!.rate*100}%の間で符号が変わります。` : '観測点の間で自社の平均成果差の符号は変わりません。'}</h3>
      <p>検討率{p*100}%で自社 {signed(cell.own.total.mean,2)} pt、他4社 {signed(cell.rivals.total.mean,2)} pt、合計 {signed(cell.market.total.mean,2)} pt。自社からの実務能力上位層の転出差は延べ {signed(cell.exits.total.mean,2)}人です。</p>
      <p>成果差は各シードの「自社の初期四半期成果 × 40」を100とする共通尺度です。ゲーム内の累積成果とは単位が異なります。</p>
    </div>
    <Markets group={group} rate={p} seed={seed} select={setSeed}/>
    <details>
      <summary>実験計画・仮定と限界 <ChevronDown size={15}/></summary>
      <p>自社と4社は同じ初期能力・年齢を持ち、社員IDは別です。競合は現職、適性、折半、抽選。適性・現職評価に誤差はなく、転入は現職能力で選考します。順位は同職内の百分位、得点は誤差のない評価点。社員は全社と比較し、5点を超える改善があれば応募します。</p>
      <p>2×2の4市場を同じシードで対応させます。選抜と転職判断の基準が食い違う2市場は経路を調べる仮想介入で、実際に選べる制度ではありません。転職判断には転入・転出とその後の配置変化が含まれます。</p>
      <p>3系列×7検討率と、能力相関1・順位・検討率15%の対照1条件。各64シードの対応差の平均 ± 1.96 × 標準誤差。点ごとの探索的区間で、多重性の調整はありません。符号の変化は観測点に限られ、実企業の境界値は推定できません。</p>
    </details>
    <div className="ch-actions">
      <button className="ch-link" onClick={() => downloadText('peter-channels.json',JSON.stringify({ groups:SERIES, replicates:REPLICATES, summary },null,2))}><Download size={15}/>全条件の集計JSON</button>
      <button className="ch-primary" onClick={() => onStart(group,p,seed)}>{playing ? '挑戦をリセットして' : ''}市場 #{seed} で遊ぶ <ArrowRight size={15}/></button>
    </div>
  </section>
}
