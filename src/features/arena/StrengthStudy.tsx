import { useState } from 'react'
import { ArrowRight, Download } from 'lucide-react'
import cells from '../../../research/peter-strength-2026-12/summary.json'
import checks from '../../../research/peter-strength-2026-12/sensitivity.json'
import { downloadText } from '../../persistence/files'
import type { Setup } from './game'
import { COMPARISON_SETUP } from './trajectory'
import { signed, StrengthBoard, StrengthNotes } from './StrengthBoard'

const correlations=[0,.5,.9]
const rates=[0,.05,.25]
function Toggle({title,options,value,onChange,format=String}:{
  title:string;options:number[];value:number;onChange:(value:number)=>void;format?:(v:number)=>string
}) {
  return <div><span>{title}</span><div role="group" aria-label={title} className="str-switch">
    {options.map(v=><button key={v} aria-pressed={value===v} onClick={()=>onChange(v)}>{format(v)}</button>)}
  </div></div>
}
export default function StrengthStudy({play}:{play:(s:Setup)=>void}) {
  const [rho,setRho]=useState(COMPARISON_SETUP.rho)
  const [rate,setRate]=useState(COMPARISON_SETUP.mobility)
  const [noise,setNoise]=useState(COMPARISON_SETUP.aptitudeNoise)
  const [focus,setFocus]=useState(2)
  const find=(r:number,m:number)=>cells.find(c=>c.noise===noise && c.rho===r && c.mobility===m)!
  const cell=find(rho,rate)
  const rows=cell.firms.map(f=>({...f,closed:f.index-f.mobilityGain.mean}))
  const effect=cell.balanced
  const low=effect.mean-1.96*effect.se,high=effect.mean+1.96*effect.se
  const merit=rows[1]!,nova=rows[2]!
  const initial=merit.initialLow
  const earlier=find(rho,0).balanced.mean
  const direction=low>0?'適性重視が優勢':high<0?'現職重視が優勢':'優劣は不明確'
  const policy=effect.mean>0?'適性重視':'現職重視'
  return <>
    <section className="arena-box study-controls">
      <Toggle title="役職間の能力相関 ρ" options={correlations} value={rho} onChange={setRho}/>
      <Toggle title="上位職の適性評価" options={[0,15]} value={noise} onChange={setNoise} format={v=>v?'誤差 15点':'正確'}/>
      <Toggle title="転職検討率 / 四半期" options={rates} value={rate} onChange={setRate} format={v=>v?v*100+'%':'なし'}/>
      <button className="arena-light" onClick={()=>play({...COMPARISON_SETUP,rho,mobility:rate,aptitudeNoise:noise})}>この条件で再生<ArrowRight size={15}/></button>
    </section>
    <div className="str-sub"><b>10年間の累積成果</b>同じ初期人員で5つの戦略を比較。ここでは32組の平均を、再生時はそのうちの1組を表示します。</div>
    <StrengthBoard mobility={rate} rows={rows} focus={focus} select={setFocus} sample={cell.n}/>
    <section className="arena-box str-observation">
      <h3>現職重視の会社に、適性の低い上司は増えたか？</h3>
      <p>課長・部長の110席のうち、適性が低い人は初期に平均 {initial.toFixed(2)} 人。10年後のMERITでは <b>{merit.low.toFixed(2)} 人</b>で、{merit.low>initial?'増加しました':merit.low<initial?'減少しました':'変わりませんでした'}。NOVAでは <b>{nova.low.toFixed(2)} 人</b>でした。</p>
      {rate>0 && <p>実務能力70点以上の純流入は、MERITで <b>{signed(merit.starNet)} 人</b>、NOVAで <b>{signed(nova.starNet)} 人</b>。転職なしと比べた5社平均の総合力は {signed(cell.sector.mean,2)} pt です。</p>}
    </section>
    <section className="arena-box strength-evidence">
      <div>
        <h2>現職の成績で昇進させると、会社は強くなるか？</h2>
        <p>適性重視 − 現職重視の総合力差（pt）。表を選ぶと上の条件も切り替わります。</p>
        <div className="str-matrix">
          <span>相関 ＼ 検討率</span>{rates.map(m=><span key={m}>{m*100}%</span>)}
          {correlations.map(r=><div key={r}><span>ρ = {r}</span>{rates.map(m=>{
            const d=find(r,m).balanced
            const positive=d.mean>0
            return <button key={m} aria-pressed={r===rho && m===rate}
              aria-label={'相関'+r+' 検討率'+m*100+'% 差'+signed(d.mean,2)+'点'}
              style={{background:positive?'rgba(39,134,91,'+Math.min(.4,.06+Math.abs(d.mean)*.025)+')':'rgba(213,128,53,'+Math.min(.42,.08+Math.abs(d.mean)*.025)+')'}}
              onClick={()=>{setRho(r);setRate(m)}}>{signed(d.mean,2)}</button>
          })}</div>)}
        </div>
        <div className="str-key"><span>＋ 適性重視が高い</span><span>− 現職重視が高い</span></div>
      </div>
      <div className="str-insight">
        <div className="arena-section"><b>{direction}</b><span>相関 {rho}　検討率 {rate*100}%</span></div>
        <strong>{signed(effect.mean,2)} <small>pt</small></strong>
        <p>近似95%区間 {signed(low,2)} 〜 {signed(high,2)} pt。{cell.n}組中{effect.mean>0?effect.wins:effect.losses}組で{policy}が上回りました。</p>
        <p>適性重視から現職重視を引いた差は、実務で {signed(cell.front,2)} pt、課長・部長で {signed(cell.leadership,2)} pt。上位職で適性が低い人は {signed(cell.upper,2)} 人{rate>0 && <>、実務上位の純流入は {signed(cell.stars,1)} 人</>}の差です。</p>
        {rate>0 && <p>転職を止めたときの差は {signed(earlier,2)} pt。転職を認めると、差は {signed(cell.interaction.mean,2)} pt 変化します。</p>}
      </div>
    </section>
    <details className="arena-box game-rules">
      <summary>追加実験　転職の動機で結論は変わるか？</summary>
      <Sensitivity play={play}/>
    </details>
    <details className="arena-box game-rules"><summary>制度の効果と会社ごとの偶然をどう分けたか</summary>
      <p>上の5社比較は各社の通常の昇進基準で集計しています。下の表では、社員IDによって異なる離職や新卒採用の影響を抑えるため、MERITとNOVAの昇進基準を開始時に入れ替えた別市場も使います。両市場とも開始後の制度変更はありません。</p>
      <p>各組で「適性重視の会社 − 現職重視の会社」を2市場で平均してから、32組の平均と標準誤差を計算しました。そのため、上の2社の差とは一致しないことがあります。区間は平均 ± 1.96 × 標準誤差です。各条件のばらつきを示す参考値で、多重比較の補正はしていません。</p>
      <p>社員は複数社を探索し、昇進と評価の重みは人によって異なります。転職コストは4点、定年は65歳、その他の退職は年率6%です。能力の成長、降格、賃金交渉は含みません。3相関 × 3検討率 × 2誤差 × 32組 × 2配置の計1,152市場による仮想実験です。</p>
      <button onClick={()=>downloadText('firm-strength.json',JSON.stringify({cells,checks},null,2))}><Download size={15}/>全条件の集計を保存</button>
    </details>
    <StrengthNotes/>
  </>
}

function Sensitivity({play}:{play:(s:Setup)=>void}) {
  const [rate,setRate]=useState(.05)
  const base=cells.filter(c=>c.noise===15 && c.rho===.5)
  const rows=[
    ...base.map(c=>({mobility:c.mobility,cost:4,preference:'individual',...c.balanced})),
    ...checks
  ]
  const rates=rows.filter(c=>c.cost===4 && c.preference==='individual').sort((a,b)=>a.mobility-b.mobility)
  return <section className="str-check">
    <p>相関 0.5・適性誤差 15点に固定</p>
    <p>社員が昇進の見込みと評価点をともに重視する場合の総合力差を示します。下の検討率を選ぶと、転職コストや動機を変えた場合と比べられます。</p>
    <div className="str-rates">{rates.map(r=><button key={r.mobility} aria-pressed={r.mobility===rate} onClick={()=>setRate(r.mobility)}>
      <span>{r.mobility*100}%</span><b>{signed(r.mean,2)}</b></button>)}</div>
    <div className="str-check-rows">
      <div><b>転職の動機とコスト</b><span>適性重視 − 現職重視</span><span>近似95%区間</span></div>
      {rows.filter(r=>r.mobility===rate).map(r=><div key={r.preference+r.cost}>
        <b>{r.preference==='promotion'?'昇進のみ':'昇進と評価'}・{r.cost}点</b>
        <strong>{signed(r.mean,2)} pt</strong>
        <span>{signed(r.mean-r.se*1.96,2)} 〜 {signed(r.mean+r.se*1.96,2)}</span>
        <button onClick={()=>play({...COMPARISON_SETUP,rho:.5,aptitudeNoise:15,mobility:rate,cost:r.cost,preference:r.preference==='promotion'?'promotion':'individual'})}>再生<ArrowRight size={13}/></button>
      </div>)}
    </div>
    <p>{rate<.05?'動機・コストの追加比較は5%と25%で行いました。':'昇進の見込みだけで選ぶ社員にすると、現職能力が高く評価される会社へ集まる動機が弱まります。'} 数値は32組の平均で、再生はそのうちの市場 #3 です。</p>
  </section>
}
