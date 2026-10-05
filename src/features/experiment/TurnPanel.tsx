import { ArrowRight, CalendarDays, ChevronRight, UserMinus, UserPlus, ArrowUpRight, CircleDashed, Play, Pause, RotateCcw } from 'lucide-react'
import { PromotionDecision } from './PromotionDecision'
import { PROMOTION_LABELS } from '../../domain/policy'
import { ageAt, turnLabel, ROLE_LABELS, type Organization } from '../../domain/organization'
import type { TurnReport, SimulationEvent, SimulationState } from '../../domain/simulation'

import type { Playback, PlaybackAction } from './playback'
import { PLAYBACK_SPEEDS } from './playback'

const number = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 1, minimumFractionDigits: 1 })
function format(value: number | undefined): string { return value === undefined ? '—' : number.format(value) }

export function TurnPanel({ state, playback, onAdvance, onReset, compact = false }: { compact?: boolean; state: SimulationState; playback: Playback & { dispatch: (action: PlaybackAction) => void }; onAdvance: () => void; onReset: () => void }) {
  const report = state.reports.at(-1)
  return <>
    <section className="simulation-toolbar" aria-label="時間の操作">
      <div className="turn-badge"><CalendarDays size={19} /><strong>{state.turn}</strong><span>/ {playback.limit}ターン · {turnLabel(state.turn)}</span><span className="playback-status">{state.turn >= playback.limit ? '完了' : playback.running ? '再生中' : '停止中'}</span></div>
      <div className="simulation-mode"><strong>{PROMOTION_LABELS[state.policy.promotion]}で昇進</strong><span>1ターン＝3か月 · 新卒採用は{state.organization.config.hiringCycle === 'annual' ? '毎年Q1' : '毎四半期'}</span></div>
      <div className="playback-actions"><label className="speed-control">速度<select aria-label="再生速度" value={playback.speed} onChange={(event) => playback.dispatch({ type: 'speed', speed: Number(event.target.value) })}>{PLAYBACK_SPEEDS.map((speed) => <option key={speed} value={speed}>{speed}倍</option>)}</select></label>
      <button className="advance-button" disabled={state.turn >= playback.limit} onClick={() => playback.dispatch({ type: playback.running ? 'pause' : 'play' })}>{playback.running ? <Pause size={16} /> : <Play size={16} />}{playback.running ? '一時停止' : '再生'}</button>
      <button className="secondary-button" disabled={playback.running || state.turn >= playback.limit} onClick={onAdvance}>1ターン進める<ArrowRight size={15} /></button>
      <button className="icon-button" aria-label="同じ会社でやり直す" title="同じ会社でやり直す（0ターンに戻ります）" onClick={onReset}><RotateCcw size={17} /></button></div>
    </section>
    {!compact && <section className="quarterly-panel" aria-label="四半期の成果と転職">
      <div className="quarterly-metrics">
        <div><span>今期の実成果</span><strong>{format(report?.grossOutput)}</strong><small>{report ? `${report.turn}ターン目・期首の${report.headcountStart}人で稼働` : '時間を進めると計算します'}</small></div>
        <div><span>他社からの入社</span><strong>{report?.incomingTransfers ?? '—'}</strong><small>能力・役職を保った企業間の移動</small></div>
        <div><span>他社への転出</span><strong>{report?.voluntaryDepartures ?? '—'}</strong><small>より昇進の見込みが高い企業へ移動</small></div>
        <div><span>累積成果</span><strong>{state.turn ? format(state.totals.grossOutput) : '—'}</strong><small>各四半期の実成果の合計</small></div>
      </div>
      <p className="turn-status" role="status">{report
        ? `${state.turn}ターン目が終了。在籍 ${report.headcountEnd}人、空席 ${report.vacancyCount}席。昇進 ${report.events.filter((event) => event.kind === 'promotion').length}人、定年 ${report.retirements}人、その他の退職 ${report.naturalDepartures}人、転職 ${report.voluntaryDepartures}人。退職合計 ${report.events.filter((event) => event.kind === 'departure').length}人、入社 ${report.events.filter((event) => event.kind === 'hire').length}人。`
        : '同じ社員の能力を保ったまま、1ターンずつ組織の変化を観察できます。'}</p>
    </section>}
  </>
}

function eventText(event: SimulationEvent, organization: Organization): { title: string; detail: string } {
  const teamLabel = (id: string | null) => organization.teams.find((team) => team.id === id)?.name ?? '経営チーム'
  if (event.kind === 'departure') return { title: `${event.employee.name} が${event.reason === 'retirement' ? '定年退職' : event.reason === 'natural' ? 'その他の退職' : '転職'}`, detail: `${ROLE_LABELS[event.employee.role]} · ${teamLabel(event.employee.teamId)} · 期末に退職${event.offer ? ` · ${event.offer.toName}へ · 見込みの差 ${event.offer.advantage.toFixed(1)}` : ''}` }
  if (event.kind === 'promotion') return { title: `${event.employee.name} が${ROLE_LABELS[event.employee.role]}に昇進`, detail: `${ROLE_LABELS[event.fromRole]} → ${ROLE_LABELS[event.employee.role]} · ${teamLabel(event.fromTeamId)} → ${teamLabel(event.employee.teamId)} · ${PROMOTION_LABELS[event.rule]} · 現職評価 ${format(event.observedScore)} / 100 · 候補${event.candidateCount}人 · 評価窓${event.evaluationWindow}ターン · 本人の観測${event.candidates.find((candidate) => candidate.employeeId === event.employee.id)?.observedTurns ?? 1}ターン` }
  if (event.kind === 'transfer') return { title: `${event.employee.name} が${event.offer.fromName}から転入`, detail: `${teamLabel(event.employee.teamId)} · 見込み ${event.offer.currentOutlook.toFixed(1)} → ${event.offer.targetOutlook.toFixed(1)} · 同じ役職で入社` }
  if (event.kind === 'hire') return { title: `${event.employee.name} が新卒入社`, detail: `${ageAt(event.employee, event.turn)}歳 · ${teamLabel(event.employee.teamId)} · 翌四半期から稼働` }
  return { title: `${teamLabel(event.teamId)} · ${ROLE_LABELS[event.role]}の空席`, detail: event.arrivalTurn ? `${event.arrivalTurn}ターン目の期末に入社予定 · 現在は欠員` : '昇進できる候補者を待っています' }
}

export function TurnEvents({ report, organization, onSelect }: { report: TurnReport | undefined; organization: Organization; onSelect: (id: string) => void }) {
  const types = [
    { kind: 'promotion', label: '昇進', Icon: ArrowUpRight },
    { kind: 'transfer', label: '転入', Icon: UserPlus },
    { kind: 'departure', label: '退職', Icon: UserMinus },
    { kind: 'hire', label: '入社', Icon: UserPlus },
    { kind: 'vacancy', label: '空席', Icon: CircleDashed },
  ] as const
  return <section className="events-panel" aria-label="選択したターンの出来事">
    <div className="events-heading"><h2>選択したターンの出来事</h2><span>{report ? `${report.turn}ターン目・期末の人事異動` : '時間を進めて観察'}</span></div>
    <div className="event-counts">{types.map(({ kind, label, Icon }) => <span key={kind} className={`event-count event-${kind}`}><Icon size={13} />{label}<strong>{report?.events.filter((event) => event.kind === kind).length ?? 0}</strong></span>)}</div>
    {!report || !report.events.length ? <p className="empty-events">{report ? '今期は人事異動も欠員もありませんでした。' : '「1ターン進める」で、退職・昇進・入社の記録がここに表示されます。'}</p>
      : <ol className="event-list" tabIndex={0} aria-label="選択したターンのイベント一覧">{report.events.map((event) => {
        const { title, detail } = eventText(event, organization)
        const Icon = types.find((item) => item.kind === event.kind)!.Icon
        const content = <><span className={`event-symbol event-${event.kind}`}><Icon size={16} /></span><span className="event-copy"><strong>{title}</strong><small>{detail}</small></span>{event.kind !== 'vacancy' && <ChevronRight size={14} />}</>
        return <li key={event.id}>{event.kind === 'vacancy' ? <div className="event-row">{content}</div> : <button className="event-row" onClick={() => onSelect(event.employee.id)}>{content}</button>}{event.kind === 'promotion' && <PromotionDecision event={event} onSelect={onSelect} />}</li>
      })}</ol>}
    <p className="events-footnote">成果は期首の配置で計算。退職・内部昇進・外部採用の後、企業間の転職を処理します。新しい配置の成果は翌四半期から反映されます。</p>
  </section>
}
