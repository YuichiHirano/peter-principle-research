import { ArrowRight, ChevronDown, Undo2 } from 'lucide-react'
import { Replication } from './ReplicationPanel'
import { ROLE_LABELS } from '../../domain/organization'
import type { SimulationState } from '../../domain/simulation'
import { ANCHORS, PERIOD, ROUNDS, title, type Round } from './engine'

export const number = (v: number) => Math.round(v).toLocaleString('ja-JP')
export const signed = (v: number, digits = 0) => Math.abs(v) < .5 * 10 ** -digits ? '0' :
  (v > 0 ? '+' : '−') + Math.abs(v).toLocaleString('ja-JP', { maximumFractionDigits: digits, minimumFractionDigits: digits })

const components = [
  ['selection','社内選抜だけ'], ['outlook','転職判断だけ'], ['interaction','相互作用']
] as const

export function Breakdown({ effects, digits = 0 }: { effects: Round['effects']; digits?: number }) {
  const scale = Math.max(.000001, ...components.map(([key]) => Math.abs(effects[key])))
  return <div className="breakdown">{components.map(([k,label]) => {
    const value = effects[k], width = Math.abs(value) / scale * 50
    return <div key={k}><span>{label}</span>
      <div><i className={value < 0 ? 'minus' : ''} style={{ left: (value < 0 ? 50 - width : 50) + '%', width: width + '%' }}/></div>
      <b>{signed(value,digits)}</b>
    </div>
  })}</div>
}

function paths(round: Round) {
  const { player, alternate } = round
  const pool = player.reports.at(-PERIOD-1)?.employees ?? player.initialOrganization.employees
  const status = (id: string, state: SimulationState) => {
    const inHouse = state.organization.employees.find(p => p.id === id)
    if (inHouse) return ROLE_LABELS[inHouse.role]
    const rival = state.rivals!.find(r => r.simulation.organization.employees.some(p => p.id === id))
    return rival ? rival.id.toUpperCase() : '市場から退出'
  }
  return pool.map(p => ({ p, actual: status(p.id,player), counter: status(p.id,alternate) }))
    .filter(d => d.actual !== d.counter).sort((a,b) => b.p.abilities.contributor - a.p.abilities.contributor)
}

export function Review({ rounds, next, undo, inspect }: {
  rounds: Round[]; next: () => void; undo: () => void; inspect: (a: SimulationState, b: SimulationState) => void
}) {
  const round = rounds.at(-1)!
  const { player, weight, other, effects, actual, counter } = round
  const final = rounds.length === ROUNDS
  const ranking = round.fixed.map((s,i) => ({ s, label: title(ANCHORS[i]!) })).sort((a,b) => b.s.totals.grossOutput - a.s.totals.grossOutput)
  const best = ranking[0]!, lead = player.totals.grossOutput - best.s.totals.grossOutput
  const different = paths(round)
  const promo = actual.promotions[0]
  return <section className="ch-paper review">
    <div className="ch-line"><h2>{final ? '10年間の決算' : `${rounds.length*2-1}〜${rounds.length*2}年目の決算`}</h2>
      <button className="ch-link" onClick={undo}><Undo2 size={15}/>この2年をやり直す</button>
    </div>
    <div className="benchmark">
      <div><span>{final ? Math.abs(lead) < 1e-6 ? '固定策の首位と同点' : lead > 0 ? '3つの固定策をすべて突破！' : '固定策の首位に届かず' : '最良の固定策との累積成果差'}</span>
        <strong>{signed(lead)} <small>pt</small></strong>
        <span>あなたの累積成果　{number(player.totals.grossOutput)} pt</span>
      </div>
      <div>{ranking.map(({ s,label }) => <div className="fixed-score" key={label}><span>{label}固定</span><b>{number(s.totals.grossOutput)}</b><span>あなたとの差 {signed(s.totals.grossOutput-player.totals.grossOutput)}</span></div>)}</div>
    </div>
    {final && <Replication schedule={{ config: player.organization.config, weights: rounds.map(r => r.weight) }}/>}
    <div className="ch-line"><h3>直近の2年で、{title(other)}を選んでいたら？</h3><span>同じ期首の5社から分岐</span></div>
    <div className="review-body">
      <div>
        <div className="review-grid">
          <span/><b>あなた · {title(weight)}</b><b>{title(other)}</b>
          <span>期間成果</span><b>{number(actual.output)}</b><b>{number(counter.output)}</b>
          <span>内部昇進</span><b>{actual.promotions.length}人</b><b>{counter.promotions.length}人</b>
          <span>上位層の転出</span><b>{actual.exits}人</b><b>{counter.exits}人</b>
        </div>
        <p>{promo ? `${promo.employee.name}が${ROLE_LABELS[promo.employee.role]}に昇進。新しい役職の適性は${promo.employee.abilities[promo.employee.role].toFixed(1)}です。` : 'この2年間は内部昇進がありませんでした。'} 転出は実務能力上位20%の延べ人数です。</p>
      </div>
      <div>
        <div className="ch-line"><h3>あなたの成果差の内訳</h3><b>{signed(effects.total)} pt</b></div>
        <Breakdown effects={effects}/>
        <p>{title(other)}を基準に、社内選抜だけ、全社員の転職先の判断だけを変更。両方を変えたときに残る差が相互作用です。</p>
      </div>
    </div>
    <details open={different.length > 0}>
      <summary>進路が分かれた期首社員　{different.length}人 <ChevronDown size={14}/></summary>
      {different.length > 0 ? <div className="path-list">
        <div><span>社員 / 実務能力</span><span>あなたの選択</span><span>{title(other)}</span></div>
        {different.map(({p,actual,counter}) => <div key={p.id}>
          <span>{p.name} · {p.abilities.contributor.toFixed(1)}<small>{p.id}</small></span><b>{actual}</b><span>{counter}</span>
        </div>)}
      </div> : <p>期末の在籍先と自社での役職は、どちらの制度でも同じでした。</p>}
    </details>
    <div className="ch-actions">
      <button className="ch-link" onClick={() => inspect(player, final ? best.s : round.alternate)}>経営ボードで詳しく比較 <ArrowRight size={15}/></button>
      <button className="ch-primary" onClick={next}>{final ? '同じ市場で再挑戦' : '次の昇進会議へ'}<ArrowRight size={16}/></button>
    </div>
    <p>経営ボードを開くと自由実験のAをあなたの会社、Bを{final ? '最良の固定策' : '直近2年の別案'}で置き換えます。実験ノートから保存できます。</p>
  </section>
}
