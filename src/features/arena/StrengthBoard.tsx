import { useState } from 'react'
import { FirmMark } from '../FirmMark'
import { FIRMS } from './game'
import type { Strength } from './strength'

export const signed = (x:number,d=1) => Math.abs(x)<.5*10**(-d) ? (0).toFixed(d) : (x>0?'+':'−')+Math.abs(x).toFixed(d)
const metrics = [
  {id:'index',label:'総合力',title:'累積の生産量',unit:'',note:'初期の生産量を毎期維持した場合を100とします。'},
  {id:'low',label:'上位職の適性不足',title:'期末の課長・部長で適性が低い人',unit:'人',note:'上位110席のうち、現役職の能力を四捨五入して40点未満の人数です。'},
  {id:'starNet',label:'実務上位の純流入',title:'実務能力70点以上の転入 − 転出',unit:'人',note:'担当者として転職した人の延べ人数です。社内昇進や定年は含みません。'}
] as const
type Metric = typeof metrics[number]['id']
export interface BoardRow extends Strength {
  closed:number
  frontGain:number
  leadGain:number
  first?:number
}
interface Props {
  rows:BoardRow[]
  focus:number
  select:(i:number)=>void
  mobility:number
  sample?:number
}
export function StrengthBoard({rows,focus,select,sample,mobility}:Props) {
  const transfers=mobility>0
  const [selected,setMetric] = useState<Metric>('index')
  const metric=!transfers && selected==='starNet' ? 'index' : selected
  const meta=metrics.find(m=>m.id===metric)!
  const item=rows[focus]!
  const sorted=rows.map((f,i)=>({...f,i})).sort((a,b)=>(metric==='low'?1:-1)*(a[metric]-b[metric]))
  const baseline=metric==='index'?100:0
  const range=rows.flatMap(f=>metric==='index'?[f.index,f.closed]:[f[metric]])
  const min=Math.floor(Math.min(baseline,...range))
  const max=Math.max(min+1,Math.ceil(Math.max(baseline,...range)))
  const x=(v:number)=>100*(v-min)/(max-min)
  const count=(v:number)=>v.toFixed(sample?1:0)
  const format=(v:number)=>metric==='index'?v.toFixed(1):metric==='low'?count(v):signed(v,sample?1:0)
  const fill=metric==='low'?'#ba683c':'var(--accent)'
  return <div className="strength-grid">
    <section className="arena-box ranking">
      <div className="arena-section"><h2>5社の比較</h2><div className="str-switch">
        {metrics.filter(m=>transfers || m.id!=='starNet').map(m=><button key={m.id} aria-pressed={m.id===metric} onClick={()=>setMetric(m.id)}>{m.label}</button>)}
      </div></div>
      <div className="str-caption"><span>{meta.title}</span>{transfers && metric==='index' && <span><i/> 転職なし</span>}</div>
      {sorted.map(f=>{
        const v=f[metric]
        return <button key={f.i} className="str-row" aria-pressed={f.i===focus} onClick={()=>select(f.i)}>
          <span><FirmMark id={FIRMS[f.i]!.id}/>{FIRMS[f.i]!.name}<small>{FIRMS[f.i]!.rule}</small></span>
          <span className="str-bar">
            <i style={{left:x(baseline)+'%'}}/>
            <span style={{left:x(Math.min(v,baseline))+'%',width:Math.abs(x(v)-x(baseline))+'%',background:v<baseline?'#bf6739':fill}}/>
            {transfers && metric==='index' && <b title={'転職なし '+f.closed.toFixed(2)} style={{left:x(f.closed)+'%'}}/>}
          </span>
          <strong>{format(v)}<small>{meta.unit}</small></strong>
        </button>
      })}
      <div className="str-axis"><span>{min}</span><span>{max}</span></div>
      <p>{meta.note} 企業を選ぶと内訳を表示します。</p>
    </section>
    <section className="firm-review" aria-live="polite">
      <div className="arena-section"><h2>{FIRMS[focus]!.name}</h2><span>{FIRMS[focus]!.rule}で昇進</span></div>
      <div className="str-score"><strong>{item.index.toFixed(2)}</strong>
        <span>総合力{sample && <small>{sample}市場中 {item.first} 回首位</small>}</span></div>
      <div className="str-delta">
        <span>{transfers ? '転職なしの総合力 '+item.closed.toFixed(2) : '初期の生産ペース（100）との差'}</span>
        <b>{signed(item.index-(transfers?item.closed:100),2)} pt</b>
      </div>
      <dl>
        <div><dt>実務による差</dt><dd>{signed(transfers?item.frontGain:item.frontIndex-100,2)} pt</dd></div>
        <div><dt>課長・部長による差</dt><dd>{signed(transfers?item.leadGain:item.leadership,2)} pt</dd></div>
        {transfers && <div><dt>実務上位の純流入</dt><dd>{signed(item.starNet,sample?1:0)} 人</dd></div>}
        <div><dt>上位職の適性不足</dt><dd>初期 {count(item.initialLow)} → {count(item.low)} 人</dd></div>
        <div><dt>適性不足の内訳</dt><dd>課長 {count(item.lowManagers)} 人　部長 {count(item.lowDirectors)} 人</dd></div>
        <div><dt>適性不足の在任割合</dt><dd>{item.headPeriods?(100*item.lowPeriods/item.headPeriods).toFixed(1)+'%':'—'}</dd></div>
        <div><dt>昇進時に適性不足</dt><dd>{item.promoted?(100*item.lowPromoted/item.promoted).toFixed(1)+'%':'昇進なし'}</dd></div>
      </dl>
      <p>{transfers ? '差は、同じ初期人員で5社間の転職を止めた場合との比較です。' : '実務は担当者だけの生産量と基準値100との差、課長・部長はその生産量に対する上司の影響です。'}</p>
    </section>
  </div>
}

export function StrengthNotes() {
  return <details className="arena-box game-rules"><summary>総合力と適性不足の読み方</summary>
    <p>総合力 ＝ 期間中の累積生産量 ÷（最初の四半期の生産量 × 経過四半期数）× 100。100なら初期の生産ペースを平均で維持しています。各社の初期能力・配置は共通で、空席の担当者の生産量はゼロです。人事異動は翌期の生産量から反映されます。</p>
    <p>四半期ごとに担当者の能力の3か月分を課ごとに合計し、担当課長の倍率（0.8〜1.2）と所属部の部長の倍率（0.9〜1.1）を掛けます。経営層は全社・全期間で固定し、倍率は1です。「実務」は倍率を両方1とした場合の生産量、「課長・部長」は倍率を掛けた増減分です。後者は部下の構成にも左右されます。利益や企業価値は推計していません。</p>
    <p>「上位職の適性不足」は期末の課長100席・部長10席のうち、現在の役職能力を四捨五入して40点未満の人数です。「適性不足の在任割合」は各期末の適性不足の延べ人数を上位職の延べ在籍人数で割ります。「昇進時に適性不足」は全昇進のうち着任時にこの条件を満たした割合です。実務上位は実務能力70点以上とし、担当者としての転入から転出を引きます。</p>
    <p>各社の昇進基準は固定。PETERは現職能力75%・上位職適性25%、MERITは現職100%、NOVAは適性100%、BLENDは折半、CHANCEは抽選です。能力相関は隣り合う役職の潜在能力の相関です。適性評価の誤差は上位職の選抜時に加える正規乱数の標準偏差で、社員は転職を判断するときに将来の評価誤差を予測しません。</p>
  </details>
}
