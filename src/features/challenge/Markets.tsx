import { signed } from './Review'
import points from '../../../research/peter-channels-2026-12/points.json'

export function Markets({ group, rate, seed, select }: {
  group: number; rate: number; seed: number; select: (seed:number) => void
}) {
  const pairs = points.filter(p => p[0] === group && p[1] === rate)
    .map(p => ({ id:p[2]!, own:p[3]!, market:p[4]! }))
  const selected = pairs.find(p => p.id === seed)!
  const scale = Math.ceil(Math.max(...pairs.flatMap(p => [Math.abs(p.own),Math.abs(p.market)]))/5)*5
  const x = (v:number) => 180+145*v/scale, y = (v:number) => 126-96*v/scale
  const diverge = ({own,market}:typeof selected) => own < 0 && market > 0
  return <div className="market-pairs">
    <svg viewBox="0 0 360 254" role="img" aria-label="横軸が自社、縦軸が5社合計の成果差。左上の市場では自社が失い業界が得ます。右の選択欄でも市場を選べます。">
      <rect x="35" y="30" width="145" height="96" rx="6" fill="#fbeadd"/>
      <path d="M35 126H325 M180 30V222" stroke="#799888"/>
      <text x="180" y="18" textAnchor="middle">業界の差 +{scale}</text>
      <text x="180" y="240" textAnchor="middle">−{scale}</text>
      <text x="29" y="130" textAnchor="end">−{scale}</text>
      <text x="330" y="130">+{scale}</text>
      <text x="325" y="144" textAnchor="end">自社の差 →</text>
      {pairs.map(p => <circle key={p.id} cx={x(p.own)} cy={y(p.market)} r="4.6" fill={diverge(p) ? '#c35e2d' : '#478162'} stroke="#fff" fillOpacity=".82" onClick={() => select(p.id)} style={{cursor:'pointer'}}>
        <title>#{p.id}　自社 {signed(p.own,2)}　業界 {signed(p.market,2)}</title>
      </circle>)}
      <circle cx={x(selected.own)} cy={y(selected.market)} r="8" strokeWidth="2" stroke="#152f27" fill="none" pointerEvents="none"/>
    </svg>
    <div>
      <h3>自社が損をして、業界が得たのは何組？</h3>
      <strong>{pairs.filter(diverge).length} / {pairs.length} 組</strong>
      <p>1点が1シード。橙は適性重視で自社の成果が減り、5社合計が増えた組です。点を選ぶと、同じ人員で挑戦できます。</p>
      <label>市場シード <select value={seed} onChange={e => select(Number(e.target.value))}>
        {pairs.map(p => <option key={p.id} value={p.id}>#{p.id}　自社 {signed(p.own,2)}　業界 {signed(p.market,2)}</option>)}
      </select></label>
    </div>
  </div>
}
