import { useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, ChevronDown, Download, Pause, Play, RotateCcw, Settings2 } from 'lucide-react'
import { turnLabel } from '../../domain/organization'
import { downloadText } from '../../persistence/files'
import { compareLimits, DEFAULT_SETUP, FIRMS, LIMIT, startMarket, stepMarket, type Setup, type Frame } from './game'
import { Career, EmployeeSearch, featured, Roster } from './EmployeeSearch'
import { diff, MarketMap } from './MarketMap'
import './arena.css'

function Settings({setup,change}:{setup:Setup;change:(s:Setup)=>void}) {
  const [draft,setDraft] = useState(setup)
  const [open,setOpen] = useState(false)
  return <>
    <button className="arena-settings" aria-expanded={open} aria-controls="market-settings" onClick={()=>setOpen(!open)}>
      <Settings2 size={16}/>転職の条件<ChevronDown size={14}/>
    </button>
    <div id="market-settings" className="arena-box settings-body" hidden={!open}>
      <div className="arena-fields">
        <label>転職先の探し方<select value={draft.search} onChange={e=>setDraft({...draft,search:e.target.value as Setup['search']})}>
          <option value="ranked">残留より良い全社</option><option value="first">第1希望のみ</option>
        </select></label>
        <label>重視するもの<select value={draft.preference} onChange={e=>setDraft({...draft,preference:e.target.value as Setup['preference']})}>
          <option value="individual">社員ごとに異なる</option><option value="promotion">昇進のみ</option><option value="evaluation">評価のみ</option>
        </select></label>
        <label>転職検討率 / 四半期<select value={draft.mobility} onChange={e=>setDraft({...draft,mobility:Number(e.target.value)})}>
          {[0,.05,.15,.25,.5,1].map(v=><option key={v} value={v}>{v*100}%</option>)}
        </select></label>
        <label>転職コスト<select value={draft.cost} onChange={e=>setDraft({...draft,cost:Number(e.target.value)})}>
          {[0,2,4,8,15,30].map(v=><option key={v} value={v}>{v} pt</option>)}
        </select></label>
        <label>市場シード<select value={draft.seed} onChange={e=>setDraft({...draft,seed:Number(e.target.value)})}>
          {Array.from({length:64},(_,i)=><option key={i} value={i+1}>#{i+1}</option>)}
        </select></label>
        <label>能力相関<select value={draft.rho} onChange={e=>setDraft({...draft,rho:Number(e.target.value)})}>
          {[0,.5,1].map(v=><option key={v} value={v}>{v}</option>)}
        </select></label>
      </div>
      <button className="arena-light" onClick={()=>{setOpen(false);change(draft)}}>この条件で最初から</button>
    </div>
  </>
}

function initial(setup:Setup) {
  const {state,frame} = stepMarket(startMarket(setup),setup)
  return {state,frames:[frame],at:0}
}
function Summary({frame}:{frame:Frame}) {
  const searching=frame.people.filter(s=>s.status==='search')
  const applicants=Object.keys(frame.match.attempts).length
  const moved=frame.match.moves.length
  const values=[
    ['転職を検討',searching.length],['残留を選択',searching.length-applicants],
    ['選考・空席待ち',applicants-moved],['転職成立',moved],
    ['うち第2希望以下',frame.match.moves.filter(m=>m.preference>1).length],
    ['異動後に逆転',frame.match.moves.filter(m=>frame.updatedGain[m.id]! < -1e-9).length],
  ] as const
  return <div className="search-summary">{values.map(([label,n])=><div key={label}><span>{label}</span><strong>{n}<small>人</small></strong></div>)}</div>
}

function UnilateralSearch({frame,mode,id}:{frame:Frame;mode:Setup['search'];id:string}) {
  const rows = compareLimits(frame.people,mode,frame.match,id)
  if (!rows.length) return null
  const name = frame.people.find(s=>s.person.id===id)!.person.name
  const best = Math.max(...rows.map(r=>r.gain))
  const current = rows.find(r=>r.current)!
  return <section className="arena-box single-search">
    <h3>{name}だけが応募先を変えたら？</h3>
    <p>ほかの社員は同じ探し方を続けます。空席の連鎖を再現し、本人の事前の効用と、勤務先が変わるほかの社員の数を比較します。</p>
    <table><thead><tr><th>応募範囲</th><th>勤務先</th><th>残留比</th><th>他の社員への影響</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.limit} className={r.current?'current-choice':''}>
        <td>{r.limit===0?'応募しない':r.limit===1?'第1希望のみ':'第'+r.limit+'希望まで'}{r.current && <small>今回</small>}</td>
        <td>{r.move ? FIRMS[r.move.to]!.name+'（'+r.move.wave+'巡目）' : '残留'}</td>
        <td>{diff(r.gain)} pt</td><td>{r.others}人</td>
      </tr>)}</tbody>
    </table>
    <p>{best-current.gain>1e-9 ? '応募範囲を変えれば、今回より '+diff(best-current.gain)+' pt 有利な勤務先を選べました。' : 'この中では、本人だけが応募範囲を変えても今回を上回れません。'} 判定は今期の応募前の見積もりに基づき、将来の昇進は保証しません。</p>
  </section>
}

export function Arena({active}:{active:boolean}) {
  const [setup,setSetup] = useState(DEFAULT_SETUP)
  const [{state,frames,at},setRun] = useState(()=>initial(DEFAULT_SETUP))
  const [watch,setWatch] = useState<string|null>(null)
  const [focus,setFocus] = useState(0)
  const [running,setRunning] = useState(false)
  const frame = frames[at]!
  const id = watch ?? featured(frame)
  const end = at+1===LIMIT

  function next() {
    if (at+1<frames.length) setRun({state,frames,at:at+1})
    else if (!end) {
      const result = stepMarket(state,setup)
      setRun({state:result.state,frames:[...frames,result.frame],at:at+1})
    }
  }
  useEffect(()=>{
    if (!active || end) setRunning(false)
    if (!active || !running || end) return
    const timer = window.setTimeout(next,450)
    return ()=>window.clearTimeout(timer)
  },[active,at,running,end,setup])
  function jump(i:number) { setRunning(false);setRun({state,frames,at:i}) }
  function reset(s:Setup) {
    setRunning(false);setWatch(null);setFocus(0);setSetup(s);setRun(initial(s))
  }
  function save() {
    const periods=frames.slice(0,at+1).map(f=>({turn:f.turn,flows:f.flows,moves:f.match.moves,updatedGain:f.updatedGain,
      first:f.first,ranked:f.ranked,searches:f.people.filter(s=>s.status==='search'),attempts:f.match.attempts}))
    downloadText(`job-search-${setup.seed}-q${at+1}.json`,JSON.stringify({version:'search-1',setup,firms:FIRMS,periods}))
  }
  return <div className="arena">
    <div className="arena-top">
      <div className="market-title">
        <h1>転職市場</h1>
        <span>市場 #{setup.seed}</span>
      </div>
      <div className="arena-tools">
        <button aria-label="行動記録" title="行動記録を保存" onClick={save}><Download size={16}/><span>行動記録</span></button>
        <button aria-label="最初から" title="最初から" onClick={()=>reset(setup)}><RotateCcw size={16}/><span>最初から</span></button>
      </div>
      <Settings setup={setup} change={reset}/>
      <p className="setup-note"><span>5社<span className="setup-detail">の制度は</span> 10年間固定</span><span>検討率 {setup.mobility*100}%</span><span>コスト {setup.cost} pt</span><span>{setup.search==='first'?'第1希望のみ':'複数社を探索'}</span></p>
    </div>
    <div className="time-control arena-box">
      <strong><CalendarDays size={19}/>{turnLabel(frame.turn)}</strong>
      <div className="timeline">
        <div className="timeline-track" aria-hidden="true">
          <i style={{width:100*(frames.length-1)/(LIMIT-1)+'%'}}/>
          <i className="elapsed" style={{width:100*at/(LIMIT-1)+'%'}}/>
        </div>
        <input aria-label="観察する四半期" aria-valuetext={turnLabel(frame.turn)} type="range" value={at} min="0" max={Math.max(1,frames.length-1)} disabled={frames.length===1} onChange={e=>jump(Number(e.target.value))}
          style={{width:`calc(${100*(frames.length-1)/(LIMIT-1)}% + 16px)`}}/>
      </div>
      <span><b>{at+1}</b> / {LIMIT} 期</span>
      <button className="arena-light" onClick={()=>{if(end) jump(0);setRunning(!running)}}>{running?<Pause size={15} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}{running?'停止':end?'再視聴':'再生'}</button>
      <button disabled={end || running} onClick={next}>次の四半期<ArrowRight size={15}/></button>
    </div>
    <Summary frame={frame}/>
    <div className="arena-stage">
      <MarketMap frame={frame} focus={focus} select={i=>{setFocus(i);setRunning(false)}}/>
      <section className="arena-box move-panel" id="job-profile">
        <EmployeeSearch frame={frame} id={id} watch={!!watch} choose={v=>{setRunning(false);setWatch(v)}}/>
      </section>
    </div>
    {watch && <Career id={watch} frames={frames} at={at} jump={jump}/>}
    <UnilateralSearch frame={frame} mode={setup.search} id={id}/>
    <div className="arena-box comparison-search">
      <h3>第1希望が埋まっていたら？</h3>
      <div><span>第1希望のみ <b>{frame.first.length}人</b></span><span>複数社を探索 <b>{frame.ranked.length}人</b></span></div>
      <p>今期の同じ空席と社員で転職成立数を比較。第2希望以下に応募する人が増えると、ほかの社員の採否も変わります。次の期には設定した方式の結果だけを引き継ぎます。</p>
    </div>
    <Roster frame={frame} focus={focus} id={id} choose={value=>{
      setWatch(value);setRunning(false)
      document.getElementById('job-profile')?.scrollIntoView({block:'center'})
    }}/>
    <details className="arena-box game-rules"><summary>社員はどうやって転職先を探す？</summary>
      <p>5社の昇進基準は10年間変わりません。現職と上位職の重みは PETER 75/25、MERIT 100/0、NOVA 0/100、BLEND 50/50。CHANCEは抽選です。社員の能力は固定で、全社の制度と候補者を知っていると仮定します。</p>
      <p>効用 ＝ 昇進への重み × 昇進推計（%）＋ 残りの重み × 評価点 − 転職コスト。残留のコストはゼロです。重みは既定で社員ごとに30〜90%から決まり、転職後も同じです。抽選企業の評価点は50です。</p>
      <p>昇進推計は、現在の候補順位を固定し、今後3年間に定年とその他の退職で直属の上位職に空きがいくつ出るかを計算したものです。本人が定年になる直前までを上限とします。将来の転入や他の候補者の退職は予測しないので、実際の昇進確率とは異なります。</p>
      <p>検討する社員は残留より有利な会社を効用順に探します。全社とも同職の空席に現職能力が高い人を優先します。選考に落ちれば次の希望へ進みます。転出で生じた空席は次の巡で開き、まだ決まっていない人が再び探します。1人の転職は四半期に1回までです。</p>
      <p>同時に転入した人によって候補順位が下がることがあります。「異動後に逆転」は移動後の効用が当初の残留案を下回るケースです。行動記録は分析用JSONです。自由実験と昇進会議は別のモデルで、ここでの転職には影響しません。</p>
    </details>
  </div>
}
