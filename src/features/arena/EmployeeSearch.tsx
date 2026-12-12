import { useState } from 'react'
import { ArrowRight, Pin, PinOff, Search as SearchIcon } from 'lucide-react'
import { ageAt, turnLabel } from '../../domain/organization'
import { FIRMS, type Frame, type Search, type Move } from './game'
import { LABELS as ROLE_LABELS } from './enterprise'
import { matchesEmployee } from '../organization/display'
import { Portrait } from '../Portrait'
import { diff, FirmName } from './MarketMap'

const company = (i:number) => FIRMS[i]!.name
const statusText = { new:'今期入社・昇進', inactive:'検討なし', top:'部長', search:'転職を検討' }
const outcome = (s:Search,move?:Move) => move ? `第${move.preference}希望へ` :
  s.status !== 'search' ? statusText[s.status] : s.options[0]!.gain > 1e-9 ? '選考・空席待ち' : '残留を選択'

export function featured(frame:Frame) {
  const fallback = frame.match.moves.find(m => m.preference>1)
  return fallback?.id ?? frame.match.moves[0]?.id ?? frame.people.find(s => s.status==='search')?.person.id ?? frame.people[0]!.person.id
}

export function EmployeeSearch({frame,id,watch,choose}:{
  frame:Frame; id:string; watch:boolean; choose:(id:string|null)=>void
}) {
  const s = frame.people.find(s => s.person.id === id)
  if (!s) return <div className="staff-profile"><h2>この期は在籍していません</h2>
    <p>{id} の入社前または退職後です。下の履歴から在籍期に移動できます。</p>
    <button onClick={() => choose(null)}>今期の注目社員を見る</button></div>
  const {person,from,options,priority} = s
  const move = frame.match.moves.find(m => m.id===id)
  const attempts = frame.match.attempts[id] ?? []
  const stay = options.find(o => o.firm === from)
  const gain = frame.updatedGain[id]
  const best = options[0]!
  return <div className="staff-profile">
    <div className="arena-section"><span className="arena-kicker">{watch ? '追跡中の社員' : '今期の注目社員'}</span>
      <button className="watch-button" aria-pressed={watch} onClick={() => choose(watch ? null : id)}>{watch ? <PinOff size={14}/> : <Pin size={14}/>}{watch ? '追跡を外す':'この人を追う'}</button>
    </div>
    <div className="staff-name">
      <Portrait id={id}/>
      <div>
        <h2>{person.name}</h2>
        <span>{Math.floor(ageAt(person,frame.turn))}歳 ・ {ROLE_LABELS[person.role]} ・ {person.id} ・ {person.teamId}</span>
      </div>
    </div>
    <div className="staff-route">
      <FirmName index={from}/><ArrowRight size={17}/>{move ? <FirmName index={move.to}/> : <b>残留</b>}<span>{outcome(s,move)}</span>
    </div>
    {stay ? <>
      <p>昇進を {Math.round(priority*100)}%、評価を {100-Math.round(priority*100)}% 重視。転職コスト {s.cost} pt</p>
      <div className="offer-table" aria-label="残留と各社への転職を比較">
        <span>勤務先</span><span>評価</span><span>昇進推計</span><span>残留比</span><span>結果</span>
        {options.map(o => {
          const events = attempts.filter(t => t.firm===o.firm)
          const last = events.at(-1)
          const note = o.firm === from ? '現職' : move?.to===o.firm ? '転職' :
            last?.outcome === 'lost' ? '選考落ち' : last?.outcome === 'empty' ? '空席なし' :
              o.gain<=1e-9 ? '見送り' : '未応募'
          return <div key={o.firm} className={move?.to===o.firm || (!move && o.firm===from) ? 'selected-offer' : ''}>
            <FirmName index={o.firm}/><span>{o.evaluation.toFixed(1)}</span>
            <span>{o.chance.toFixed(1)}%</span><span>{o.firm === from ? '基準' : diff(o.gain)}</span><span>{note}</span>
          </div>
        })}
      </div>
      <div className="search-reason">
        {move ? <>
          <div className="gain-change"><span>転職前の予想 <b>{diff(move.gain)} pt</b></span><ArrowRight size={14}/><span>異動後の再計算 <b>{diff(gain!)} pt</b></span></div>
          <p>{move.preference>1 ? `第1希望の${company(best.firm)}に入れず、` : ''}{move.wave}巡目で{company(move.to)}に決定。
            {gain! < -1e-9 ? '同時に移った人を含めると昇進見込みが下がり、当初の残留案を下回りました。' : '異動後の同僚で昇進見込みを計算し直しています。'}</p>
        </> : <p>{s.status === 'new' ? '入社・昇進の直後は次の四半期まで転職しません。' : s.status === 'inactive' ? '今期は転職を検討していません。表は検討した場合の試算です。' :
          best.gain <= 1e-9 ? '転職コストを引くと、現職より有利な転職先がありません。' : '残留より有利な応募先で、今期は席を確保できませんでした。'}</p>}
      </div>
      <details><summary>候補順位と応募の経緯</summary>
        <p>今後 {s.horizon} 四半期の昇進を推計。担当者 {person.abilities.contributor.toFixed(1)}　課長 {person.abilities.manager.toFixed(1)}　部長 {person.abilities.executive.toFixed(1)}</p>
        {options.map(o => <p key={o.firm}>{company(o.firm)}　{o.rank ? `候補${o.rank}位` : '抽選'}　同職の初期空席 {o.seats}　効用 {o.utility.toFixed(2)}</p>)}
        {attempts.map((a,i) => <p key={i}>{a.wave}巡目　{company(a.firm)}　{a.outcome==='hired' ? '採用' : a.outcome==='lost' ? '他の応募者を優先' : '空席なし'}</p>)}
      </details>
    </> : <p>部長は昇進の最終段階です。経営層は固定のため、部長は転職市場に参加しません。</p>}
  </div>
}

export function Roster({frame,focus,choose,id}:{
  frame:Frame; focus:number; choose:(id:string)=>void; id:string
}) {
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('flows')
  const [page,setPage] = useState(0)
  const moves = new Map(frame.match.moves.map(m => [m.id,m]))
  const rows = frame.people.filter(s => {
    const move = moves.get(s.person.id)
    if (query.trim()) return matchesEmployee(s.person, query)
    switch(filter) {
      case 'flows':return move && (move.to===focus || move.from===focus)
      case 'hired':return !!move
      case 'other':return move && move.preference>1
      case 'lost':return !move && frame.match.attempts[s.person.id]
      case 'stayed':return !move && s.status==='search' && !frame.match.attempts[s.person.id]
      case 'reversal':return move && frame.updatedGain[move.id]! < -1e-9
      default:return true
    }
  })
  const index = Math.min(page,Math.max(0,Math.ceil(rows.length/8)-1))
  return <section className="arena-box roster">
    <div className="arena-section">
      <h2>社員の選択　{rows.length}人</h2>
      <div className="roster-search">
        <select value={filter} disabled={!!query.trim()} aria-label="社員の絞り込み" onChange={e => {setFilter(e.target.value);setPage(0)}}>
          <option value="flows">{company(focus)}の転入・転出</option><option value="hired">全社の転職者</option>
          <option value="other">第2希望以下で成立</option><option value="lost">選考・空席待ち</option>
          <option value="stayed">残留を選択</option><option value="reversal">異動後に逆転</option><option value="all">全社員</option>
        </select>
        <label><SearchIcon size={14}/><input aria-label="全社員を検索" type="search" placeholder="human番号・ID" value={query} onChange={e => {setQuery(e.target.value);setPage(0)}}/></label>
      </div>
    </div>
    {!rows.length && <p>該当者がいません。別の条件を選択してください。</p>}
    {rows.slice(index*8,index*8+8).map(s => {
      const m = moves.get(s.person.id)
      return <button className="roster-row" key={s.person.id} aria-pressed={s.person.id===id} onClick={() => choose(s.person.id)}>
        <b className="roster-person"><Portrait id={s.person.id}/><span>{s.person.name}<small>{s.person.id}</small></span></b>
        <span>{company(s.from)} {m ? '→ '+company(m.to) : ''}</span>
        <span>{outcome(s,m)}</span><b>{m ? diff(m.gain)+' pt' : '—'}</b>
      </button>
    })}
    {rows.length>8 && <div className="roster-pages"><button disabled={!index} onClick={() => setPage(index-1)}>前へ</button>{index+1} / {Math.ceil(rows.length/8)}<button disabled={(index+1)*8>=rows.length} onClick={() => setPage(index+1)}>次へ</button></div>}
  </section>
}

export function Career({id,frames,at,jump}: {id:string; frames:Frame[]; at:number; jump:(i:number)=>void}) {
  return <section className="arena-box career">
    <h3>{frames.find(f=>f.people.some(s=>s.person.id===id))?.people.find(s=>s.person.id===id)?.person.name} の勤務先と役職</h3>
    <div>{frames.map((f,i) => {
      const s = f.people.find(s => s.person.id===id)
      const move = f.match.moves.find(m => m.id===id)
      return <button key={i} disabled={!s} aria-pressed={at===i} onClick={() => jump(i)}>
        {turnLabel(f.turn)}<b>{s ? (move ? '→ ' : '')+company(move?.to ?? s.from) : '在籍外'}</b>{s && ROLE_LABELS[s.person.role]}
      </button>
    })}</div>
  </section>
}
