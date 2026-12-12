import { useMemo, useState } from 'react'
import { ArrowRight, BriefcaseBusiness, Check, ChevronDown, UsersRound } from 'lucide-react'
import type { SimulationState } from '../../domain/simulation'
import { Portrait } from '../Portrait'
import { preview, title } from './engine'

type Forecast = ReturnType<typeof preview>
type Candidate = Forecast['candidates'][number]

function CandidateMap({ forecast, weight }: { forecast: Forecast; weight: number }) {
  const [selected, setSelected] = useState('')
  const { candidates, exposed } = forecast
  const leader = candidates[0]!
  const focused = candidates.find(c => c.person.id === selected) ?? leader
  const x = (v: number) => 39 + 3.9 * v, y = (v: number) => 236 - 2.14 * v
  const point = (c: Candidate) => [x(c.person.abilities.contributor), y(c.person.abilities.manager)] as const
  const [cx, cy] = point(leader)
  const ticks = [0, 25, 50, 75, 100]
  return <div className="candidate-map">
    <div className="ch-line"><h3>実務担当 {candidates.length}人の分布</h3><span>点を選ぶと詳細を表示</span></div>
    <svg viewBox="0 0 447 268" role="img" aria-label="横軸は実務能力、縦軸は管理適性。破線は最有力候補と同点になる組み合わせ。下のリストからも社員を選べます。">
      <text x="9" y="11">管理適性 ↑</text>
      {ticks.map(t => <g key={t}>
        <path d={`M39 ${y(t)}H429M${x(t)} 22V236`} stroke="#dce4ef" strokeDasharray="3 3"/>
        <text x="30" y={y(t)+4} textAnchor="end">{t}</text>
        <text x={x(t)} y="253" textAnchor="middle">{t}</text>
      </g>)}
      <text x="235" y="266" textAnchor="middle">実務能力 →</text>
      <svg x="39" y="22" width="390" height="214" overflow="hidden">
        <path d={`M${cx-39-(100-weight)*16} ${cy-22-weight*16*2.14/3.9} l${(100-weight)*32} ${weight*32*2.14/3.9}`} stroke="#5278ce" strokeWidth="1.5" strokeDasharray="6 4" fill="none"/>
      </svg>
      {candidates.slice().reverse().map(c => {
        const [px, py] = point(c)
        const risk = exposed.includes(c)
        return <g key={c.person.id} transform={`translate(${px},${py})`} onClick={() => setSelected(c.person.id)} style={{ cursor:'pointer' }}>
          <title>{c.person.name}　実務 {c.person.abilities.contributor.toFixed(1)} / 管理 {c.person.abilities.manager.toFixed(1)}</title>
          {c === focused && <circle r="10" fill="none" stroke="#2045a8" strokeWidth="1.6"/>}
          <circle r={c === leader ? 6 : risk ? 5 : 4.5} fill={c === leader ? '#2453c1' : risk ? '#d66d39' : '#90aee2'} stroke="white" strokeWidth="1"/>
          <circle r="8" fill="transparent"/>
        </g>
      })}
    </svg>
    <div className="map-key"><span>最有力・同点線</span><span>他社が有利な上位層 {exposed.length}人</span></div>
    <div className="map-readout">
      <select value={focused.person.id} aria-label="実務担当の詳細" onChange={e => setSelected(e.target.value)}>
        {candidates.map((c,i) => <option key={c.person.id} value={c.person.id}>{i+1}位　{c.person.name}　{c.person.id}</option>)}
      </select>
      <span>実務 <b>{focused.person.abilities.contributor.toFixed(1)}</b>　管理 <b>{focused.person.abilities.manager.toFixed(1)}</b></span>
    </div>
  </div>
}

function Profile({ candidate, risk = false }: { candidate: Candidate; risk?: boolean }) {
  const { person, gap, destination } = candidate
  return <div className="candidate-profile">
    <div className="profile-name"><Portrait id={person.id}/><div><strong>{person.name}</strong><small>{person.teamId} · {person.id}</small></div></div>
    {(['contributor','manager'] as const).map(role => <div key={role} className="ability-row">
      {role === 'manager' ? '管理適性' : '実務能力'}
      <span><i style={{ width: person.abilities[role] + '%' }}/></span>
      <b>{person.abilities[role].toFixed(1)}</b>
    </div>)}
    <p>{risk ? `${destination}では見込み指数が自社より${gap.toFixed(1)}点高くなります。` : `選抜点 ${candidate.score.toFixed(1)}。いま管理職に空きが出た場合の第1候補です。`}</p>
  </div>
}

export function Decision({ state, weight, choose, commit, busy }: {
  state: SimulationState; weight: number; choose: (w: number) => void; commit: () => void; busy: boolean
}) {
  const forecast = useMemo(() => preview(state, weight), [state, weight])
  const risk = forecast.exposed[0]
  return <section className="ch-paper decision">
    <div className="ch-line"><h2>昇進の基準を決める</h2><span>今後2年で定年を迎える管理・経営職　<b>{forecast.retiring.length}人</b></span></div>
    <div className="weight-options" aria-label="現職能力と上位職適性の配分">
      {[100,75,50,25,0].map(w => <button key={w} aria-pressed={w === weight} disabled={busy} onClick={() => choose(w)}>
        <b>{w === weight && <Check size={14}/>}{title(w)}</b>
        <span>{w} / {100-w}</span>
      </button>)}
    </div>
    <div className="ratio-key"><span>← 現職能力を評価</span><span>上位職適性を評価 →</span></div>
    <div className="decision-body">
      <CandidateMap forecast={forecast} weight={weight}/>
      <div className="forecast" aria-live="polite">
        <div><h3><BriefcaseBusiness size={16}/>昇進の最有力候補</h3><Profile candidate={forecast.candidates[0]!}/></div>
        <div className="risk"><h3><UsersRound size={16}/>引き留めたい実務のエース</h3>
          {risk ? <Profile candidate={risk} risk/> : <p>{state.organization.config.mobilityRate ? 'いまは社外で見込みが5点超上がる実務上位者はいません。' : 'この市場では転職がありません。'}</p>}
        </div>
      </div>
    </div>
    <div className="ch-actions">
      <details><summary>予測の読み方 <ChevronDown size={14}/></summary>
        <p>数字は現職能力 / 上位職適性の重み（%）。管理職から経営職への昇進にも使います。破線は選抜点が首位と並ぶ位置です。</p>
        <p>実務能力が母集団の上位20%に入り、他社での見込み指数が5点超高くなる人を橙色で示し、最大差の人を紹介します。首位と重なる場合は緑を優先します。順位方式は候補者内の百分位、得点方式は選抜点です。</p>
        <p>予測は期首の配置を固定した試算です。退職や昇進、空席、転職の検討や受入選考によって実際の結果は変わります。</p>
      </details>
      <button className="ch-primary" onClick={commit} disabled={busy}>{busy ? '比較する市場を計算中…' : `${title(weight)}で2年進める`}<ArrowRight size={17}/></button>
    </div>
  </section>
}
