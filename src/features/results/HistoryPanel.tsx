import type { MonthlyReport } from '../../domain/simulation'
export function seriesPoints(values: readonly number[], width = 600, height = 100): string {
  const low = Math.min(0, ...values), high = Math.max(1, ...values), span = high - low
  return values.map((value, index) => `${values.length > 1 ? index / (values.length - 1) * width : width / 2},${height - (value - low) / span * height}`).join(' ')
}
export function HistoryPanel({ reports, selectedMonth, onSelect }: { reports: readonly MonthlyReport[]; selectedMonth: number | null; onSelect: (month: number | null) => void }) {
  if (!reports.length) return <section className="history-panel"><h2>月次指標の推移</h2><p>時間を進めると、成果と役職への適合を時系列で確認できます。</p></section>
  const month = selectedMonth && selectedMonth <= reports.length ? selectedMonth : reports.length
  const report = reports[month - 1]!
  let cumulative = 0
  const nets = reports.map((item) => cumulative += item.netOutput)
  const series = [ { title: '月次の実成果', values: reports.map((item) => item.grossOutput), suffix: '' }, { title: '累積純成果', values: nets, suffix: '' }, { title: '役職との不適合率', values: reports.map((item) => item.mismatchRate * 100), suffix: '%' } ]
  return <section className="history-panel" aria-label="成果の推移">
    <div className="section-heading"><div><h2>月次指標の推移</h2><p>グラフを選ぶと、その月の成果と出来事を振り返れます。</p></div><button className="text-link" onClick={() => onSelect(null)}>最新月を見る</button></div>
    <div className="history-charts">{series.map(({ title, values, suffix }) => <div key={title} className="history-chart"><span>{title}</span><strong>{values[month - 1]!.toLocaleString('ja-JP', { maximumFractionDigits: 1 })}{suffix}</strong>
      <svg viewBox="-4 -6 608 118" role="img" aria-label={`${title}、1〜${reports.length}か月目`} onClick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); onSelect(Math.min(reports.length, Math.max(1, Math.round((event.clientX - rect.left) / rect.width * (reports.length - 1)) + 1))) }}>
        <line x1="0" y1="100" x2="600" y2="100" stroke="#d8ddcd" /><polyline points={seriesPoints(values)} fill="none" stroke="#58724c" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        <line x1={reports.length > 1 ? (month - 1) / (reports.length - 1) * 600 : 300} x2={reports.length > 1 ? (month - 1) / (reports.length - 1) * 600 : 300} y1="0" y2="105" stroke="#b99352" strokeDasharray="4 4" />
      </svg><div className="chart-axis"><span>1か月目</span><span>{reports.length}か月目</span></div></div>)}</div>
    <label className="history-slider">参照する月 <strong>{month}か月目</strong><input aria-label="参照する月" type="range" min="1" max={reports.length} value={month} onInput={(event) => onSelect(Number(event.currentTarget.value))} onChange={(event) => onSelect(Number(event.target.value))} /></label>
    <div className="history-summary"><span>月末 {report.headcountEnd}人</span><span>空席 {report.vacancyCount}席</span><span>給与 {report.payroll.toFixed(1)}</span><span>採用 {report.hiringCost.toFixed(1)}</span><span>適性検査 {report.assessmentCost.toFixed(1)}</span><span>研修 {report.trainingCost.toFixed(1)}</span><span>観測KPI平均 {report.averageKpi.toFixed(1)}</span><span>満足度 {report.averageSatisfaction.toFixed(1)}</span><span>転職 {report.voluntaryDepartures}人（うち高能力者 {report.highAbilityDepartures}人）</span><span>平均適合度 {report.averageFit.toFixed(1)}</span></div>
    <p className="help-text">{month}か月目の記録を参照中。現在の会社は{reports.length}か月目のままです。不適合は表示適合度40未満の月末在籍者の割合です。</p>
  </section>
}
