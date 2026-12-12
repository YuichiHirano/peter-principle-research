import { useState } from 'react'
import { DIVISIONS, SPAN } from './enterprise'
import { getCurrentFit, getFitBand } from '../../domain/organization'
import { FIRMS, LIMIT } from './game'
import type { Period } from './trajectory'

export function Leadership({frames,at,focus,choose}:{
  frames:Period[];at:number;focus:number;choose:(id:string)=>void
}) {
  const [division,setDivision]=useState(0)
  const indices=division<0?Array.from({length:DIVISIONS},(_,i)=>i):
    [division,...Array.from({length:SPAN},(_,j)=>DIVISIONS+division*SPAN+j)]
  const now=frames[at]!.chairs[focus]!
  return <section className="arena-box chair-history">
    <div className="arena-section">
      <h2>{FIRMS[focus]!.name} の課長・部長</h2>
      <select aria-label="表示する部" value={division} onChange={e=>setDivision(Number(e.target.value))}>
        <option value={-1}>全部長を比較</option>
        {Array.from({length:DIVISIONS},(_,i)=><option key={i} value={i}>第{i+1}部の部長と課長</option>)}
      </select>
      <div className="chair-legend"><span>40点未満</span><span>40〜69点</span><span>70点以上</span></div>
    </div>
    <p>10部・100課のうち、選択した役職を表示します。1マスは四半期末の役職適性です。白線は着任を示します。行を選ぶと今期の在任者を追跡できます。</p>
    <div className="chair-scale">{Array.from({length:10},(_,i)=><span key={i}>{i+1}年</span>)}</div>
    {indices.map(i=>{
      const chair=now[i]
      const label=i<DIVISIONS?(division<0?'第'+(i+1)+'部':'部長'):'課長 '+((i-DIVISIONS)%SPAN+1)
      return <button className="chair-row" key={i} disabled={!chair} onClick={()=>chair && choose(chair.id)}>
        <span>{label}</span>
        <span className="chair-slots">
          {frames.slice(0,at+1).map((f,j)=>{
            const e=f.chairs[focus]![i]
            const previous=j ? frames[j-1]!.chairs[focus]![i] : f.original[focus]![i]
            return <i key={j} className={e?getFitBand(getCurrentFit(e)):'empty'}
              style={{width:100/LIMIT+'%',borderLeft:e?.id!==previous?.id?'2px solid white':''}}
              title={e?e.name+'　'+Math.round(getCurrentFit(e))+'点':'空席'}/>
          })}
        </span>
        <span>{chair?chair.name:'空席'}</span><b>{chair?Math.round(getCurrentFit(chair)):'—'}</b>
      </button>
    })}
  </section>
}
