import { useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, BookOpen, Check, ChevronRight, FlaskConical, GitBranch, Info, Layers3, List, Network, RotateCcw, Search, SlidersHorizontal, Users, X } from 'lucide-react'
import { FIT_LABELS, getCurrentFit, getFitBand, type FitBand } from './domain/organization'
import { createOrganization } from './simulation/initialize'
import { CsvExport } from './features/results/CsvExport'
import { monthlyExport } from './persistence/csv'
import { FilePanel } from './features/experiment/FilePanel'
import { SharePanel } from './features/experiment/SharePanel'
import { SavePanel } from './features/experiment/SavePanel'
import { ScenariosPanel } from './features/experiment/ScenariosPanel'
import { ExperimentSettings } from './features/experiment/ExperimentSettings'
import { createSimulation, getPositions } from './simulation/month'
import type { DisplayMode } from './features/organization/display'
import { EmployeeDetails } from './features/organization/EmployeeDetails'
import { EmployeeList, matchesEmployee, OrganizationMap } from './features/organization/OrganizationMap'
import { MonthlyEvents, MonthlyPanel } from './features/experiment/MonthlyPanel'
import { ComparisonPanel, type Company } from './features/results/ComparisonPanel'
import { branchCompany } from './simulation/branch'
import { BranchPanel } from './features/experiment/BranchPanel'
import { replayPair } from './simulation/batch'
import { BatchPanel } from './features/research/BatchPanel'
import { ObjectivesPanel } from './features/results/ObjectivesPanel'
import { TurnoverPanel } from './features/results/TurnoverPanel'
import { HorizonPanel } from './features/results/HorizonPanel'
import { HistoryPanel } from './features/results/HistoryPanel'
import { usePlayback } from './features/experiment/playback'

export default function App() {
  const playback = usePlayback()
  const { dispatch } = playback
  const [activeCompany, setActiveCompany] = useState<Company>('A')
  const simulation = activeCompany === 'B' && playback.comparison ? playback.comparison : playback.simulation
  const organization = simulation.organization
  const defaultEmployee = organization.employees.find((employee) => employee.role === 'contributor' && employee.abilities.manager - employee.abilities.contributor >= 20) ?? organization.employees[0] ?? simulation.departures.at(-1)?.employee
  const [selectedId, setSelectedId] = useState(defaultEmployee?.id ?? '')
  const [displayMode, setDisplayMode] = useState<DisplayMode>('potential')
  const [view, setView] = useState<'map' | 'list'>('map')
  const [query, setQuery] = useState('')
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null)
  const modelDialog = useRef<HTMLDialogElement>(null)
  const activeEmployee = organization.employees.find((person) => person.id === selectedId)
  const departure = simulation.departures.find((record) => record.employee.id === selectedId)
  const employee = activeEmployee ?? departure?.employee
  const selectedTeam = organization.teams.find((team) => team.id === employee?.teamId)
  const headcount = organization.employees.length
  const capacity = getPositions(organization).length
  const averageFit = headcount ? organization.employees.reduce((sum, person) => sum + getCurrentFit(person), 0) / headcount : 0
  const counts = { executive: 0, manager: 0, contributor: 0 }
  for (const person of organization.employees) counts[person.role] += 1
  const latestReport = simulation.reports.at(-1)
  const observedScores = Object.fromEntries(organization.employees.map((person) => [person.id, latestReport?.observations.find((item) => item.employeeId === person.id && item.role === person.role)?.score]))
  const viewedReport = simulation.reports.find((report) => report.month === selectedMonth) ?? latestReport
  const fitCounts = organization.employees.reduce<Record<FitBand, number>>((counts, person) => {
    counts[getFitBand(getCurrentFit(person))] += 1
    return counts
  }, { high: 0, medium: 0, low: 0 })
  const matchingCount = organization.employees.filter((person) => matchesEmployee(person, query)).length

  function resetView() {
    setSelectedId(defaultEmployee?.id ?? '')
    setQuery('')
    setSelectedMonth(null)
    setView('map')
  }

  function selectEmployee(id: string) {
    setSelectedId(id)
    if (window.matchMedia('(max-width: 760px)').matches) {
      requestAnimationFrame(() => document.getElementById('employee-profile')?.scrollIntoView({ block: 'start' }))
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace">組織の表示へ移動</a>
      <header className="app-header">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); resetView() }} aria-label="Peter Lab ホーム">
          <span className="brand-icon"><Network size={22} strokeWidth={1.8} /></span><span>Peter<span className="brand-light">Lab</span><span className="brand-period">.</span></span>
        </a>
        <div className="header-divider" />
        <span className="header-description">組織設計の実験室</span>
        <div className="header-right"><span className="local-badge"><span />ブラウザの中の、小さな会社</span><button className="icon-button" aria-label="このモデルについて" onClick={() => modelDialog.current?.showModal()}><BookOpen size={19} /></button></div>
      </header>

      <div className="app-body">
        <aside className="sidebar" aria-label="ワークスペースのメニュー">
          <div className="sidebar-section-title">WORKSPACE</div>
          <nav aria-label="表示の切り替え">
            <button className={`nav-item ${view === 'map' ? 'active' : ''}`} onClick={() => setView('map')} aria-current={view === 'map' ? 'page' : undefined}><Network size={18} />組織マップ<ChevronRight size={15} /></button>
            <button className={`nav-item ${view === 'list' ? 'active' : ''}`} onClick={() => setView('list')} aria-current={view === 'list' ? 'page' : undefined}><Users size={18} />社員一覧<span className="nav-count">{headcount}</span></button>
          </nav>
          <div className="sidebar-rule" />
          <div className="sidebar-section-title">この会社の条件</div>
          <dl className="conditions-list"><div><dt>組織のかたち</dt><dd>3階層</dd></div><div><dt>定員</dt><dd>{capacity}人</dd></div><div><dt>能力の共通性</dt><dd>{organization.config.correlation}</dd></div><div><dt>自然退職</dt><dd>年6%</dd></div></dl>
          <p className="conditions-hint">役職が隣り合うときの、潜在能力の共通性です。</p>
          <button className="text-link" onClick={() => modelDialog.current?.showModal()}>モデルの前提を読む<ArrowUpRight size={14} /></button>

          <div className="sidebar-bottom"><FlaskConical size={21} strokeWidth={1.5} /><p>いい組織は、<br />問いからはじまる。</p><span>一人ひとりの強みに、<br />目を向けてみましょう。</span><div className="sidebar-version">PETER LAB <span>v{organization.modelVersion}</span></div></div>
        </aside>

        <main id="workspace" className="workspace">
          <div className="page-heading"><div><div className="breadcrumb">ワークスペース<ChevronRight size={12} /><span>サンプル組織</span></div><h1>組織を、ひと月ずつ。</h1><p>退職が空席をつくり、昇進が次の空席を生む。1か月ずつ、会社の変化を観察しましょう。</p></div><span className="sample-label"><span />{simulation.month === 0 ? '初期配置' : `${simulation.month}か月目・月末`}</span></div>

          {playback.initialError && <p role="alert" className="research-panel">{playback.initialError}</p>}
          <ScenariosPanel onSelect={(scenario) => { const { config, policyA, policyB } = scenario.experiment; const initial = createOrganization({ ...config, scenarioId: scenario.id, scenarioVersion: scenario.version }); dispatch({ type: 'replace', simulation: createSimulation(initial, policyA), comparison: createSimulation(initial, policyB) }); resetView() }} />
          <ExperimentSettings config={organization.config} policy={playback.simulation.policy} policyB={playback.comparison?.policy ?? playback.simulation.policy} onStart={(config, policy, policyB) => { const initial = createOrganization(config); dispatch({ type: 'replace', simulation: createSimulation(initial, policy), comparison: createSimulation(initial, policyB) }); resetView() }} />
          <MonthlyPanel state={simulation} playback={playback} onAdvance={() => dispatch({ type: 'step' })} onReset={() => { dispatch({ type: 'reset' }); resetView() }} />

          <ComparisonPanel a={playback.simulation} b={playback.comparison ?? playback.simulation} active={activeCompany} onSelect={(company, id) => { setActiveCompany(company); if (id) selectEmployee(id) }} />
          <BranchPanel state={simulation} company={activeCompany} running={playback.running} branch={playback.branch} a={playback.simulation} b={playback.comparison ?? playback.simulation} onBranch={(policy) => { const { a, b } = branchCompany(simulation, policy); dispatch({ type: 'replace', simulation: a, comparison: b, branch: { month: simulation.month, netAtBranch: simulation.totals.netOutput, source: activeCompany } }); setSelectedMonth(null) }} />
          <BatchPanel onReplay={(source, row) => { const { a, b } = replayPair(source, row); dispatch({ type: 'replace', simulation: a, comparison: b }); resetView() }} experiment={{ config: organization.config, policyA: playback.simulation.policy, policyB: playback.comparison?.policy ?? playback.simulation.policy }} />
          <ObjectivesPanel a={playback.simulation} b={playback.comparison ?? playback.simulation} />
          <div id="sharing" className="sharing-tools">
          <FilePanel playback={playback} onLoad={({ a, b, branch }) => { dispatch({ type: 'replace', simulation: a, comparison: b, branch }); resetView() }} />
          <SharePanel playback={playback} />
          <SavePanel playback={playback} onLoad={({ a, b, branch }) => { dispatch({ type: 'replace', simulation: a, comparison: b, branch }); resetView() }} />
          </div>
          <h2 className="active-company-heading">{activeCompany}社の詳しい記録</h2>
          <div className="overview-row" aria-label="組織の概要">
            <section className="overview-item"><div className="overview-label"><Users size={15} />月末の在籍人数</div><div className="overview-value">{headcount}<span>人</span></div><span className={`overview-detail ${capacity > headcount ? 'vacancy-summary' : ''}`}>定員 {capacity}人 · 空席 {capacity - headcount}席</span></section>
            <section className="overview-item"><div className="overview-label"><Layers3 size={15} />階層ごとの人数</div><div className="hierarchy-metric"><strong>{counts.executive}</strong><ArrowDown size={12} /><strong>{counts.manager}</strong><ArrowDown size={12} /><strong>{counts.contributor}</strong></div><span className="overview-detail">経営職 ・ 管理職 ・ 実務担当</span></section>
            <section className="overview-item"><div className="overview-label"><GitBranch size={15} />平均の役職適合度</div><div className="overview-value">{headcount ? averageFit.toFixed(1) : '—'}<span>/ 100</span></div><span className="overview-detail">月末に在籍する社員の潜在値</span></section>
            <section className="overview-item fit-distribution"><div className="overview-label">適合度の分布<span className="tiny-label">{headcount}人</span></div><div className="distribution-bar" aria-hidden="true">{(['high', 'medium', 'low'] as const).map((band) => <span key={band} className={`fit-${band}`} style={{ width: `${headcount ? fitCounts[band] / headcount * 100 : 0}%` }} />)}</div><div className="distribution-labels">{(['high', 'medium', 'low'] as const).map((band) => <span key={band}><i className={`legend-dot fit-${band}`} />{FIT_LABELS[band]}<strong>{fitCounts[band]}</strong></span>)}</div></section>
          </div>

          <TurnoverPanel state={simulation} />
          <details className="research-panel"><summary>結果を表データで持ち出す — 月次CSV</summary><p className="help-text">現在選択中の{activeCompany}社の1〜{simulation.month}月を出力します。単位・欠測の定義・条件は同じ実験IDのJSONで保存できます。</p><CsvExport label="月次CSV" disabled={simulation.month === 0} makeBundle={(name, id) => monthlyExport(simulation, activeCompany, name, id)} /></details>
          <HorizonPanel reports={simulation.reports} onSelect={setSelectedMonth} />
          <HistoryPanel reports={simulation.reports} selectedMonth={selectedMonth} onSelect={setSelectedMonth} />

          <div className="explorer-layout">
            <div className="organization-column">
            <section className="organization-panel" aria-label="組織の表示">
              <div className="organization-toolbar"><div className="view-switch" aria-label="表示形式"><button className={view === 'map' ? 'active' : ''} onClick={() => setView('map')} aria-pressed={view === 'map'}><Network size={15} />マップ</button><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-pressed={view === 'list'}><List size={15} />一覧</button></div><label className="search-field"><Search size={15} /><input type="search" placeholder="社員を探す…" aria-label="社員を検索" value={query} onChange={(event) => setQuery(event.target.value)} /></label><button className="icon-button reset-button" aria-label="検索と選択をリセット" title="検索と選択をリセット（時間は戻りません）" onClick={resetView}><RotateCcw size={15} /></button></div>
              <label className="display-control">組織図の数値<select aria-label="組織図の数値" value={displayMode} onChange={(event) => setDisplayMode(event.target.value as DisplayMode)}><option value="potential">役職適合度（潜在値）</option><option value="observed">観測評価（会社に見える値）</option></select></label><div className="map-subheader"><div><span className="map-title">サンプル組織</span><span className="subtle-separator">/</span><span>在籍 {headcount}人</span></div><span className="viewing-badge"><span />{displayMode === 'potential' ? '潜在能力を表示' : '現職の直近月の観測を表示'}</span></div>
              {query && <div className="search-status" role="status">{matchingCount}人が一致{view === 'map' ? ' · 一致する社員を強調しています' : ''}{matchingCount === 0 && '。名前・社員ID・役職をお試しください。'}</div>}
              {view === 'map' ? <OrganizationMap organization={organization} selectedId={selectedId} query={query} mode={displayMode} scores={observedScores} onSelect={selectEmployee} /> : <EmployeeList organization={organization} selectedId={selectedId} query={query} mode={displayMode} scores={observedScores} onSelect={selectEmployee} />}
              <div className="map-legend"><span>{displayMode === 'potential' ? '役職との適合度' : '観測評価 / 100'}</span><span><i className="legend-dot fit-high" />高い <small>70–100</small></span><span><i className="legend-dot fit-medium" />中程度 <small>40–69</small></span><span><i className="legend-dot fit-low" />低い <small>0–39</small></span><span className="vacant-legend">− 空席</span></div>
            </section>
            <MonthlyEvents report={viewedReport} organization={organization} onSelect={selectEmployee} />
            </div>

            {employee ? <EmployeeDetails state={simulation} employee={employee} team={selectedTeam} departureReason={departure?.reason} departedMonth={activeEmployee ? undefined : departure?.month} /> : <aside className="employee-details">社員を選んで詳細を確認できます。</aside>}
          </div>

          <div className="observation-note"><span className="observation-icon"><Info size={17} /></span><div><strong>「仕事ができる」は、役割によって変わる。</strong><p>今の役職との適合度が低くても、別の役職では強みを発揮するかもしれません。</p></div><span className="observation-label">観察のヒント</span></div>
          <footer className="workspace-footer"><span><Check size={12} />同じシードから、同じ経過を再現</span><span>SEED <code>{organization.config.seed}</code><span className="footer-dot">·</span>保存した実験は「保存と再開」から開けます</span></footer>
        </main>
      </div>

      <nav className="mobile-comparison-bar" aria-label="モバイルの比較操作"><div><strong>{simulation.month} / {playback.limit}か月</strong><span>純成果 B − A <b>{((playback.comparison ?? playback.simulation).totals.netOutput - playback.simulation.totals.netOutput).toLocaleString('ja-JP', { maximumFractionDigits: 1, signDisplay: 'always' })}</b></span></div><div>{(['A', 'B'] as const).map((company) => <button key={company} aria-pressed={activeCompany === company} onClick={() => setActiveCompany(company)}>{company}社の表示</button>)}<a href="#sharing">保存・共有</a></div></nav>
      <dialog ref={modelDialog} className="model-dialog" aria-labelledby="model-title" onClick={(event) => { if (event.target === event.currentTarget) modelDialog.current?.close() }}>
        <div className="dialog-header"><div className="dialog-icon"><SlidersHorizontal size={21} /></div><button className="icon-button" aria-label="モデルの説明を閉じる" onClick={() => modelDialog.current?.close()}><X size={20} /></button></div>
        <div className="dialog-eyebrow">ABOUT THIS EXPERIMENT</div><h2 id="model-title">この会社の、前提。</h2><p className="dialog-intro">Peter Labは、モデル上の社員と組織を観察する実験室です。1か月ごとの成果と、人事異動を試せます。</p>
        <dl className="model-facts"><div><dt>3つの役職と111人</dt><dd>経営職1人、管理職10人、実務担当100人。10人の実務担当に1人の管理職がつきます。社員名は架空です。</dd></div><div><dt>役職ごとに異なる適性</dt><dd>社員は3役職それぞれの潜在能力を持ちます。画面の0〜100は、その能力を変換した相対的な尺度です。</dd></div><div><dt>能力の共通性は{organization.config.correlation}</dt><dd>隣り合う役職の初期潜在能力に相関を設定しています。表示値や、この111人だけの実測相関が必ず設定値になるわけではありません。</dd></div><div><dt>同じ会社を再現するシード</dt><dd><code>{organization.config.seed}</code> を使って能力を生成しています。表示切替や社員の選択で能力・配置は変わりません。</dd></div><div><dt>現在できること</dt><dd>再生・停止・速度変更・リセット、成果・費用を見る、自然退職・昇進・入社を追うことができます。評価誤差と仕事の運、昇進制度のA/B比較を設定できます。学習・研修・評価への行動反応、報酬・専門職コース、満足度に応じた転職を設定できます。一括実験と途中分岐で制度の差を確かめられます。</dd></div><div><dt>月末に人が動き、翌月から仕事が変わる</dt><dd>月初の配置で成果と給与を計算し、その後に退職・昇進・入社を処理します。自然退職は年率6%の仮定です。管理職の空席を上位から設定した制度で埋め、実務担当の欠員は翌月末に外部採用で補います。</dd></div><div><dt>昇進は現在の役職での観測実績から</dt><dd>実務担当は本人の実成果、管理職は配下の定員1人当たり成果を0〜100の尺度に換算して選抜します。適性を使う制度は誤差付きの推定値で選抜します。潜在能力を選抜関数に直接渡しません。</dd></div><div><dt>成果とコストの単位</dt><dd>実務成果に上司と経営職の効果を掛けて会社の成果を計算します。月給は実務20・管理35・経営60、採用費は入社1人につき40。すべて実験上のコスト単位です。</dd></div></dl>
        <div className="dialog-footnote">適合度はモデル内の値です。実在の社員や企業の成果を予測するものではありません。</div>
      </dialog>
    </div>
  )
}
