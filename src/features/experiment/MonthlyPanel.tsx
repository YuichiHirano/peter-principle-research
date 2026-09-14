import { ArrowRight, CalendarDays, ChevronRight, UserMinus, UserPlus, ArrowUpRight, CircleDashed, Play, Pause, RotateCcw } from 'lucide-react'
import { PromotionDecision } from './PromotionDecision'
import { PROMOTION_LABELS } from '../../domain/policy'
import { ROLE_LABELS, type Organization } from '../../domain/organization'
import type { MonthlyReport, SimulationEvent, SimulationState } from '../../domain/simulation'

import type { Playback, PlaybackAction } from './playback'
import { PLAYBACK_SPEEDS } from './playback'

const number = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
function format(value: number | undefined): string { return value === undefined ? '—' : number.format(value) }

export function MonthlyPanel({ state, playback, onAdvance, onReset, compact = false }: { compact?: boolean; state: SimulationState; playback: Playback & { dispatch: (action: PlaybackAction) => void }; onAdvance: () => void; onReset: () => void }) {
  const report = state.reports.at(-1)
  return <>
    <section className="simulation-toolbar" aria-label="時間の操作">
      <div className="month-badge"><CalendarDays size={19} /><strong>{state.month}</strong><span>/ {playback.limit}か月</span><span className="playback-status">{state.month >= playback.limit ? '完了' : playback.running ? '再生中' : '停止中'}</span></div>
      <div className="simulation-mode"><strong>{PROMOTION_LABELS[state.policy.promotion]}で昇進</strong><span>{state.month === 0 ? '初期配置からスタート' : '月末の配置を表示中'} · 採用は1か月待ち</span></div>
      <div className="playback-actions"><label className="speed-control">速度<select aria-label="再生速度" value={playback.speed} onChange={(event) => playback.dispatch({ type: 'speed', speed: Number(event.target.value) })}>{PLAYBACK_SPEEDS.map((speed) => <option key={speed} value={speed}>{speed}倍</option>)}</select></label>
      <button className="advance-button" disabled={state.month >= playback.limit} onClick={() => playback.dispatch({ type: playback.running ? 'pause' : 'play' })}>{playback.running ? <Pause size={16} /> : <Play size={16} />}{playback.running ? '一時停止' : '再生'}</button>
      <button className="secondary-button" disabled={playback.running || state.month >= playback.limit} onClick={onAdvance}>1か月進める<ArrowRight size={15} /></button>
      <button className="icon-button" aria-label="同じ会社でやり直す" title="同じ会社でやり直す（0か月に戻ります）" onClick={onReset}><RotateCcw size={17} /></button></div>
    </section>
    {!compact && <section className="monthly-panel" aria-label="月次の成果と費用">
      <div className="monthly-metrics">
        <div><span>今月の実成果</span><strong>{format(report?.grossOutput)}</strong><small>{report ? `${report.month}か月目・月初の${report.headcountStart}人で稼働` : '時間を進めると計算します'}</small></div>
        <div><span>今月の費用</span><strong>{format(report?.totalCost)}</strong><small>給与 {format(report?.payroll)}（実績連動 {format(report?.bonusPay)}・専門職加算 {format(report?.specialistPay)}を含む） ＋ 採用 {format(report?.hiringCost)} ＋ 適性検査 {format(report?.assessmentCost)} ＋ 研修 {format(report?.trainingCost)}</small></div>
        <div><span>今月の純成果</span><strong className={report && report.netOutput < 0 ? 'negative-value' : 'positive-value'}>{format(report?.netOutput)}</strong><small>実成果 − すべての費用</small></div>
        <div><span>累積純成果</span><strong>{state.month ? format(state.totals.netOutput) : '—'}</strong><small>{state.month ? `1〜${state.month}か月目の合計` : 'コスト単位で比較します'}</small></div>
      </div>
      <p className="month-status" role="status">{report
        ? `${state.month}か月目が終了。在籍 ${report.headcountEnd}人、空席 ${report.vacancyCount}席。昇進 ${report.events.filter((event) => event.kind === 'promotion').length}人、自然退職 ${report.naturalDepartures}人、転職 ${report.voluntaryDepartures}人。退職合計 ${report.events.filter((event) => event.kind === 'departure').length}人、入社 ${report.events.filter((event) => event.kind === 'hire').length}人。`
        : '同じ社員の能力を保ったまま、1か月ずつ組織の変化を観察できます。'}</p>
    </section>}
  </>
}

function eventText(event: SimulationEvent, organization: Organization): { title: string; detail: string } {
  const teamLabel = (id: string | null) => organization.teams.find((team) => team.id === id)?.name ?? '経営チーム'
  if (event.kind === 'departure') return { title: `${event.employee.name} が${event.reason === 'natural' ? '自然退職' : '転職'}`, detail: `${ROLE_LABELS[event.employee.role]} · ${teamLabel(event.employee.teamId)} · 月末に退職${event.offer ? ` · 社外給与 ${event.offer.pay.toFixed(1)} · 受諾差 ${event.offer.advantage.toFixed(1)}` : ''}` }
  if (event.kind === 'promotion') return { title: `${event.employee.name} が${ROLE_LABELS[event.employee.role]}に昇進`, detail: `${ROLE_LABELS[event.fromRole]} → ${ROLE_LABELS[event.employee.role]} · ${teamLabel(event.fromTeamId)} → ${teamLabel(event.employee.teamId)} · ${PROMOTION_LABELS[event.rule]} · 現職評価 ${format(event.observedScore)} / 100 · 候補${event.candidateCount}人 · 評価窓${event.evaluationWindow}か月 · 本人の観測${event.candidates.find((candidate) => candidate.employeeId === event.employee.id)?.observedMonths ?? 1}か月` }
  if (event.kind === 'specialist') return { title: `${event.employee.name} が専門職に昇格`, detail: `実務担当を継続 · 評価 ${event.observedScore.toFixed(1)} ≧ 基準 ${event.threshold} · 給与プレミアム ${(event.premium * 100).toFixed(0)}%は翌月から` }
  if (event.kind === 'hire') return { title: `${event.employee.name} が入社`, detail: `${teamLabel(event.employee.teamId)} · 採用費 ${event.cost} · 翌月から稼働` }
  return { title: `${teamLabel(event.teamId)} · ${ROLE_LABELS[event.role]}の空席`, detail: event.arrivalMonth ? `${event.arrivalMonth}か月目の月末に入社予定 · 現在は欠員` : '昇進できる候補者を待っています' }
}

export function MonthlyEvents({ report, organization, onSelect }: { report: MonthlyReport | undefined; organization: Organization; onSelect: (id: string) => void }) {
  const types = [
    { kind: 'promotion', label: '昇進', Icon: ArrowUpRight },
    { kind: 'specialist', label: '専門職', Icon: ArrowUpRight },
    { kind: 'departure', label: '退職', Icon: UserMinus },
    { kind: 'hire', label: '入社', Icon: UserPlus },
    { kind: 'vacancy', label: '空席', Icon: CircleDashed },
  ] as const
  return <section className="events-panel" aria-label="選択した月の出来事">
    <div className="events-heading"><h2>選択した月の出来事</h2><span>{report ? `${report.month}か月目・月末の人事異動` : '時間を進めて観察'}</span></div>
    <div className="event-counts">{types.map(({ kind, label, Icon }) => <span key={kind} className={`event-count event-${kind}`}><Icon size={13} />{label}<strong>{report?.events.filter((event) => event.kind === kind).length ?? 0}</strong></span>)}</div>
    {!report || !report.events.length ? <p className="empty-events">{report ? '今月は人事異動も欠員もありませんでした。' : '「1か月進める」で、退職・昇進・入社の記録がここに表示されます。'}</p>
      : <ol className="event-list" tabIndex={0} aria-label="選択した月のイベント一覧">{report.events.map((event) => {
        const { title, detail } = eventText(event, organization)
        const Icon = types.find((item) => item.kind === event.kind)!.Icon
        const content = <><span className={`event-symbol event-${event.kind}`}><Icon size={16} /></span><span className="event-copy"><strong>{title}</strong><small>{detail}</small></span>{event.kind !== 'vacancy' && <ChevronRight size={14} />}</>
        return <li key={event.id}>{event.kind === 'vacancy' ? <div className="event-row">{content}</div> : <button className="event-row" onClick={() => onSelect(event.employee.id)}>{content}</button>}{event.kind === 'promotion' && <PromotionDecision event={event} onSelect={onSelect} />}</li>
      })}</ol>}
    <p className="events-footnote">成果・給与は月初の配置で計算。昇進と入社による新しい役割・給与は、翌月から反映されます。</p>
  </section>
}
