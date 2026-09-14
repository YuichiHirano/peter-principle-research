import { useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUpRight, BookOpen, Check, ChevronRight, FlaskConical, Building2, ChartNoAxesCombined, NotebookPen, Sigma, LayoutDashboard, GitBranch, Info, Layers3, List, Network, RotateCcw, Search, SlidersHorizontal, Users, X } from 'lucide-react'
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

import { GameDashboard } from './features/game/GameDashboard'
import { IndustryPanel } from './features/game/IndustryPanel'
import { MathLab } from './features/game/MathLab'
import { industrySeries, RIVAL_STRATEGIES } from './simulation/industry'
import type { OrganizationConfig } from './domain/organization'
import type { Policy } from './domain/policy'
import './features/game/game.css'
const PAGES = [
  { id: 'board', label: '経営ボード', short: '経営', icon: LayoutDashboard, eyebrow: 'MANAGEMENT' },
  { id: 'industry', label: '業界比較', short: '業界', icon: ChartNoAxesCombined, eyebrow: 'INDUSTRY' },
  { id: 'people', label: '組織と人材', short: '組織', icon: Building2, eyebrow: 'PEOPLE' },
  { id: 'math', label: '数理ラボ', short: '数理', icon: Sigma, eyebrow: 'MATHEMATICS' },
  { id: 'policy', label: '制度を設計', short: '制度', icon: SlidersHorizontal, eyebrow: 'DESIGN' },
  { id: 'notes', label: '実験ノート', short: '保存', icon: NotebookPen, eyebrow: 'EXPERIMENTS' },
] as const
type Page = typeof PAGES[number]['id']

export default function App() {
  const playback = usePlayback()
  const { dispatch } = playback
  const [page, setPage] = useState<Page>('board')
  const currentPage = PAGES.find((p) => p.id === page)!
  const own = playback.simulation, other = playback.comparison ?? own
  const series = useMemo(() => industrySeries(own, playback.rivals ?? []), [own, playback.rivals])
  function navigate(next: Page) { setPage(next); window.scrollTo({ top: 0 }) }
  function startExperiment(config: OrganizationConfig, a: Policy, b: Policy) {
    const initial = createOrganization(config)
    dispatch({ type: 'replace', simulation: createSimulation(initial, a), comparison: createSimulation(initial, b) })
    resetView(); setActiveCompany('A'); navigate('board')
  }
  function inspectOwn(id: string) { setActiveCompany('A'); setPage('people'); selectEmployee(id); requestAnimationFrame(() => document.getElementById('employee-profile')?.scrollIntoView({ block: 'start' })) }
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
    <div className="app-shell game-shell">
      <a className="skip-link" href="#workspace">メイン画面へ移動</a>
      <header className="app-header">
        <a className="brand" href="#" onClick={(e) => { e.preventDefault(); navigate('board') }} aria-label="Peter Lab ホーム"><span className="brand-icon"><Network size={22}/></span><span>Peter<span className="brand-light">Lab</span><span className="brand-period">.</span></span></a>
        <span className="header-description">組織の未来をつくる、経営シミュレーション</span><div className="header-right"><span className="local-badge"><span/>LOCAL SIMULATION</span><button className="icon-button" aria-label="このモデルについて" onClick={() => modelDialog.current?.showModal()}><BookOpen size={19}/></button></div>
      </header>
      <div className="app-body">
        <aside className="sidebar" aria-label="ワークスペースのメニュー"><div className="sidebar-section-title">YOUR WORKSPACE</div><nav aria-label="メインメニュー">{PAGES.map(({id,label,icon: Icon}) => <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={18}/>{label}{page === id && <ChevronRight size={14}/>}</button>)}</nav><div className="sidebar-rule"/><div className="sidebar-section-title">WORLD CONDITIONS</div><dl className="conditions-list"><div><dt>参加企業</dt><dd>自社 + 5社</dd></div><div><dt>初期の定員</dt><dd>111人 / 社</dd></div><div><dt>能力の共通性</dt><dd>ρ = {own.organization.config.correlation}</dd></div><div><dt>能力の成長</dt><dd>{own.organization.config.growthEnabled ? 'ON' : 'OFF'}</dd></div></dl><button className="text-link" onClick={() => navigate('policy')}>世界の条件を変える<ArrowUpRight size={14}/></button><div className="sidebar-bottom"><FlaskConical size={23}/><p>よい経営には、<br/>よい仮説がある。</p><span>問いを立て、制度を変え、<br/>数理で確かめよう。</span><div className="sidebar-version">MODEL <span>v{organization.modelVersion}</span></div></div></aside>
        <main id="workspace" className="workspace game-workspace">
          <div className="workspace-path"><span>WORKSPACE<ChevronRight size={12}/><b>{currentPage.label}</b></span><span>{own.month === 0 ? 'INITIAL STATE' : <>YEAR {Math.ceil(own.month / 12)}<i/> MONTH {(own.month - 1) % 12 + 1} · 月末</>}</span></div>
          <MonthlyPanel compact state={own} playback={playback} onAdvance={() => dispatch({type:'step'})} onReset={() => {dispatch({type:'reset'}); resetView()}}/>
          {playback.initialError && <p role="alert" className="research-panel">{playback.initialError}</p>}
          {page !== 'board' && <div className="game-page-title"><span className="game-eyebrow">{currentPage.eyebrow}</span><h1>{currentPage.label}</h1><p>{page === 'industry' ? '同じ条件から歩み始めた6社。制度の違いが、どんな成長を生むでしょう。' : page === 'people' ? '役職ごとの強みと、一人ひとりの変化に目を向けましょう。' : page === 'math' ? '仮説を動かし、仕組みを知り、複数の試行で確かめる。' : page === 'policy' ? '環境と人事制度を組み合わせて、あなたの経営仮説を試そう。' : '実験を保存して、次の問いにつなげましょう。'}</p></div>}
          <div hidden={page !== 'board'}><GameDashboard state={own} series={series} running={playback.running} onSelect={inspectOwn} onIndustry={() => navigate('industry')} onMath={() => navigate('math')} onSettings={() => navigate('policy')}/></div>
          <div hidden={page !== 'industry'}><IndustryPanel own={own} series={series} onAdopt={(id) => {const strategy = RIVAL_STRATEGIES.find((s) => s.id === id); if(strategy) startExperiment(own.organization.config, strategy.policy, other.policy)}}/></div>
          <div hidden={page !== 'math'}>
            <MathLab key={JSON.stringify(own.organization.config)} state={own} onApplyCorrelation={(rho) => startExperiment({...own.organization.config,correlation:rho},own.policy,other.policy)} onSettings={() => navigate('policy')}/>
            <div className="research-divider"><span className="game-eyebrow">03 / TEST YOUR HYPOTHESIS</span><h2>一度の結果から、確かな比較へ。</h2><p>自社Aと比較案B。環境をそろえた対照実験で、偶然による揺らぎも観察します。</p></div>
            <ComparisonPanel a={own} b={other} active={activeCompany} onSelect={(company,id) => { setActiveCompany(company); if(id) {setPage('people'); selectEmployee(id)} }}/>
            <ObjectivesPanel a={own} b={other}/>
            <BatchPanel onReplay={(source,row) => {const {a,b} = replayPair(source,row);dispatch({type:'replace',simulation:a,comparison:b});resetView();navigate('board')}} experiment={{config:own.organization.config,policyA:own.policy,policyB:other.policy}}/>
          </div>
          <div hidden={page !== 'policy'}>
            <ScenariosPanel onSelect={(scenario) => {const {config,policyA,policyB}=scenario.experiment;startExperiment({...config,scenarioId:scenario.id,scenarioVersion:scenario.version},policyA,policyB)}}/>
            <ExperimentSettings expanded key={JSON.stringify([own.organization.config,own.policy,other.policy])} config={own.organization.config} policy={own.policy} policyB={other.policy} onStart={startExperiment}/>
            <BranchPanel state={simulation} company={activeCompany} running={playback.running} branch={playback.branch} a={own} b={other} onBranch={(policy) => {const {a,b} = branchCompany(simulation,policy);dispatch({type:'replace',simulation:a,comparison:b,branch:{month:simulation.month,netAtBranch:simulation.totals.netOutput,source:activeCompany}});setSelectedMonth(null);navigate('math')}}/>
          </div>
          <div hidden={page !== 'notes'} id="sharing" className="sharing-tools"><div className="game-card notebook-intro"><NotebookPen size={25}/><div><h2>今日の発見を、次の実験へ。</h2><p>条件のURL共有、ブラウザへの保存、JSONでの持ち出しに対応。他社は保存した環境と経過月から再計算されます。</p></div></div>
            <FilePanel playback={playback} onLoad={({a,b,branch}) => {dispatch({type:'replace',simulation:a,comparison:b,branch});resetView();navigate('board')}}/>
            <SharePanel playback={playback}/>
            <SavePanel playback={playback} onLoad={({a,b,branch}) => {dispatch({type:'replace',simulation:a,comparison:b,branch});resetView();navigate('board')}}/>
          </div>
          <div hidden={page !== 'people'}><div className="company-detail-switch"><span>観察する会社</span>{(['A','B'] as const).map((company) => <button key={company} aria-pressed={activeCompany === company} onClick={() => setActiveCompany(company)}>{company === 'A' ? '自社 A' : '比較案 B'}</button>)}</div>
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
          </div>
          <footer className="workspace-footer"><span><Check size={12}/>同じシードから、同じ経過を再現</span><span>SEED <code>{own.organization.config.seed}</code><span className="footer-dot">·</span> MODEL v{organization.modelVersion}</span></footer>
        </main>
      </div>
      <nav className="game-mobile-nav" aria-label="モバイルのメインメニュー">{PAGES.map(({id,short,icon:Icon}) => <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={20}/><span>{short}</span></button>)}</nav>
      <dialog ref={modelDialog} className="model-dialog" aria-labelledby="model-title" onClick={(event) => { if (event.target === event.currentTarget) modelDialog.current?.close() }}>
        <div className="dialog-header"><div className="dialog-icon"><SlidersHorizontal size={21} /></div><button className="icon-button" aria-label="モデルの説明を閉じる" onClick={() => modelDialog.current?.close()}><X size={20} /></button></div>
        <div className="dialog-eyebrow">ABOUT THIS EXPERIMENT</div><h2 id="model-title">この会社の、前提。</h2><p className="dialog-intro">Peter Labは、モデル上の社員と組織を観察する実験室です。1か月ごとの成果と、人事異動を試せます。</p>
        <dl className="model-facts"><div><dt>3つの役職と111人</dt><dd>経営職1人、管理職10人、実務担当100人。10人の実務担当に1人の管理職がつきます。社員名は架空です。</dd></div><div><dt>役職ごとに異なる適性</dt><dd>社員は3役職それぞれの潜在能力を持ちます。画面の0〜100は、その能力を変換した相対的な尺度です。</dd></div><div><dt>能力の共通性は{organization.config.correlation}</dt><dd>隣り合う役職の初期潜在能力に相関を設定しています。表示値や、この111人だけの実測相関が必ず設定値になるわけではありません。</dd></div><div><dt>同じ会社を再現するシード</dt><dd><code>{organization.config.seed}</code> を使って能力を生成しています。表示切替や社員の選択で能力・配置は変わりません。</dd></div><div><dt>現在できること</dt><dd>再生・停止・速度変更・リセット、成果・費用を見る、自然退職・昇進・入社を追うことができます。評価誤差と仕事の運、昇進制度のA/B比較を設定できます。学習・研修・評価への行動反応、報酬・専門職コース、満足度に応じた転職を設定できます。一括実験と途中分岐で制度の差を確かめられます。</dd></div><div><dt>月末に人が動き、翌月から仕事が変わる</dt><dd>月初の配置で成果と給与を計算し、その後に退職・昇進・入社を処理します。自然退職は年率6%の仮定です。管理職の空席を上位から設定した制度で埋め、実務担当の欠員は翌月末に外部採用で補います。</dd></div><div><dt>昇進は現在の役職での観測実績から</dt><dd>実務担当は本人の実成果、管理職は配下の定員1人当たり成果を0〜100の尺度に換算して選抜します。適性を使う制度は誤差付きの推定値で選抜します。潜在能力を選抜関数に直接渡しません。</dd></div><div><dt>成果とコストの単位</dt><dd>実務成果に上司と経営職の効果を掛けて会社の成果を計算します。月給は実務20・管理35・経営60、採用費は入社1人につき40。すべて実験上のコスト単位です。</dd></div></dl>
        <div className="dialog-footnote">適合度はモデル内の値です。実在の社員や企業の成果を予測するものではありません。</div>
      </dialog>
    </div>
  )
}
