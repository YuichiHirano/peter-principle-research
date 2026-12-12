import { FirmMark } from '../FirmMark'
import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FIRMS, sum, type Frame } from './game'

export const diff = (v:number) => Math.abs(v) < 1e-9 ? '0' :
  (v > 0 ? '+' : '−') + (Math.abs(v)<.005 ? Math.abs(v).toPrecision(2) : Math.abs(v).toFixed(2))

export function FirmName({index}: {index:number}) {
  return <b className="firm-name"><FirmMark id={FIRMS[index]!.id}/>{FIRMS[index]!.name}</b>
}

interface Props {
  frame: Frame
  focus: number
  select: (i:number) => void
}

type Direction = 'in' | 'out'

// Stack the bands around the centre of the selected company. One person
// occupies the same width on both sides, even when the net flow is nonzero.
function Bands({counts, scale, direction, active}: {counts:number[]; scale:number; direction:Direction; active:number|null}) {
  const id = useId()
  const incoming = direction === 'in'
  const color = incoming ? '#306af6' : '#00a795'
  const start = incoming ? 0 : 100
  const end = 100-start
  const total = sum(counts)
  return <svg className={`bands ${direction}`} viewBox="0 0 100 320" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id={id} x1={start+'%'} x2={end+'%'}>
        <stop stopColor={color} stopOpacity=".18"/>
        <stop offset="1" stopColor={color} stopOpacity=".66"/>
      </linearGradient>
    </defs>
    {counts.map((n,i) => {
      if (!n) return null
      const y = i*80+40
      const thickness = n*scale
      const offset = sum(counts.slice(0,i))
      const top = 160 + (offset-total/2)*scale
      const from = y-thickness/2
      return <g key={i} opacity={active===null || active===i ? 1 : .28}>
        <path fill={`url(#${id})`} stroke="white" strokeWidth=".8" vectorEffect="non-scaling-stroke"
          d={`M${start} ${from} C50 ${from} 50 ${top} ${end} ${top} v${thickness} C50 ${top+thickness} 50 ${from+thickness} ${start} ${from+thickness}Z`}/>
        <rect x={incoming ? 0 : 97} y={from} width="3" height={thickness} fill={color}/>
      </g>
    })}
  </svg>
}

export function MarketMap({frame,focus,select}: Props) {
  const [active, setActive] = useState<number|null>(null)
  const peers = FIRMS.map((_,i)=>i).filter(i=>i!==focus)
  const counts = {
    in: peers.map(i=>frame.flows[i]![focus]!),
    out: peers.map(i=>frame.flows[focus]![i]!),
  }
  const incoming = sum(counts.in)
  const outgoing = sum(counts.out)
  const scale = Math.min(20, 136/Math.max(1,incoming,outgoing), 60/Math.max(1,...counts.in,...counts.out))
  const net = incoming-outgoing
  const name = FIRMS[focus]!.name
  function companies(direction:Direction) {
    const inbound = direction==='in'
    return <div className={`counterparties ${direction}`}>
      {peers.map((index,i)=>{
        const firm = FIRMS[index]!
        const n = counts[direction][i]!
        const route = inbound ? `${firm.name}から${name}へ` : `${name}から${firm.name}へ`
        return <button key={i} title={firm.name+'を中心に表示'}
          onPointerEnter={()=>setActive(i)} onPointerLeave={()=>setActive(null)}
          onFocus={()=>setActive(i)} onBlur={()=>setActive(null)}
          onClick={()=>{setActive(null); select(index)}}
          aria-label={`${route}${n}人、${firm.name}を中心に表示`}>
          <FirmMark id={FIRMS[index]!.id}/>
          <span>{firm.name}<strong>{n}<small>人</small></strong></span>
        </button>
      })}
    </div>
  }
  return <section className="arena-map arena-box">
    <div className="market-caption">
      <h2>今期の転職経路</h2>
      <label>
        <FirmMark id={FIRMS[focus]!.id}/>
        <select aria-label="中心に表示する会社" value={focus} onChange={e=>{setActive(null); select(Number(e.target.value))}}>
          {FIRMS.map((firm,i)=><option key={firm.id} value={i}>{firm.name}</option>)}
        </select>
        <ChevronDown size={15}/>
      </label>
    </div>
    <div className="flow-labels"><span>転入元</span><span>転出先</span></div>
    <div className="flow-chart" role="group" aria-label={name+'の人材移動。企業を選択すると図の中心が切り替わります'}>
      {companies('in')}
      <Bands active={active} counts={counts.in} scale={scale} direction="in"/>
      <div className="flow-center">
        <FirmMark id={FIRMS[focus]!.id}/>
        <b>{name}</b>
        <span>{FIRMS[focus]!.rule}</span>
      </div>
      <Bands active={active} counts={counts.out} scale={scale} direction="out"/>
      {companies('out')}
      {!incoming && !outgoing && <p className="empty-flow">{frame.match.moves.length ? 'この会社の転出入なし' : '今期の移動なし'}</p>}
    </div>
    <div className="map-explanation" aria-live="polite">
      <span className="sr-only">{name}</span>
      <span>転入 <b>{incoming}</b>人</span>
      <span>転出 <b>{outgoing}</b>人</span>
      <span>純増減 <b>{net>0?'+':''}{net}</b>人</span>
      <span>昇進 <b>{frame.promotions[focus]}</b>人</span>
    </div>
  </section>
}
