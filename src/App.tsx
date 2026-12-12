import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, Flag, Ellipsis, ChartColumn, ArrowDown, ArrowUpRight, BookOpen, Building2, ChartNoAxesCombined, NotebookPen, Sigma, LayoutDashboard, GitBranch, Layers3, List, Network, RotateCcw, Search, SlidersHorizontal, Users, X } from 'lucide-react'
import { FIT_LABELS, getCurrentFit, getFitBand, type FitBand } from './domain/organization'
import { createOrganization } from './simulation/initialize'
import { CsvExport } from './features/results/CsvExport'
import { quarterlyExport } from './persistence/csv'
import { FilePanel } from './features/experiment/FilePanel'
import { SharePanel } from './features/experiment/SharePanel'
import { SavePanel } from './features/experiment/SavePanel'
import { ScenariosPanel } from './features/experiment/ScenariosPanel'
import { ExperimentSettings } from './features/experiment/ExperimentSettings'
import { createSimulation, getPositions } from './simulation/turn'
import { matchesEmployee, type DisplayMode } from './features/organization/display'
import { EmployeeDetails } from './features/organization/EmployeeDetails'
import { EmployeeList, OrganizationMap } from './features/organization/OrganizationMap'
import { TurnEvents, TurnPanel } from './features/experiment/TurnPanel'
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
const Challenge = lazy(() => import('./features/challenge/Challenge').then(m => ({default:m.Challenge})))
import { Arena, MarketPlayer } from './features/arena/Arena'
const PAGES = [
  { id: 'arena', label: '企業の総合力', short: '総合力', icon: ChartColumn },
  { id: 'options', label: 'オプション', short: '追加', icon: Ellipsis },
  { id: 'board', label: '経営ボード', short: '経営', icon: LayoutDashboard },
  { id: 'industry', label: '業界比較', short: '業界', icon: ChartNoAxesCombined },
  { id: 'people', label: '組織と人材', short: '組織', icon: Building2 },
  { id: 'math', label: '数理ラボ', short: '数理', icon: Sigma },
  { id: 'policy', label: '制度を設計', short: '制度', icon: SlidersHorizontal },
  { id: 'notes', label: '実験ノート', short: '保存', icon: NotebookPen },
] as const
const OPTIONS = [
  { id: 'challenge', label: '昇進会議', icon: Flag, description: '自社の昇進基準を2年ごとに決め、10年間の成果を固定戦略と比べます。' },
  { id: 'market', label: '転職市場を追う', icon: ArrowLeftRight, description: '5社の昇進基準を固定し、社員ごとの応募先や転職後のキャリアを追います。' },
] as const
type MenuItem = typeof PAGES[number]['id']
type Page = Exclude<MenuItem, 'options'> | typeof OPTIONS[number]['id']

export default function App() {
  const playback = usePlayback()
  const { dispatch } = playback
  const [page, setPage] = useState<Page>(window.location.hash.startsWith('#experiment=') ? 'board' : 'arena')
  const [openedChallenge, setOpenedChallenge] = useState(false)
  const [openedMarket, setOpenedMarket] = useState(false)
  const optionsDialog = useRef<HTMLDialogElement>(null)
  const enterprise = page === 'arena' || page === 'market'
  const independent = page === 'challenge' || enterprise
  const currentMenu = page === 'challenge' || page === 'market' ? 'options' : page
  const currentPage = PAGES.find((p) => p.id === currentMenu)!
  const own = playback.simulation, other = playback.comparison ?? own
  const series = useMemo(() => industrySeries(own, own.rivals ?? []), [own, own.rivals])
  function navigate(next: Page | MenuItem) {
    if (next === 'options') {
      optionsDialog.current?.showModal()
      return
    }
    optionsDialog.current?.close()
    if (next === 'challenge') setOpenedChallenge(true)
    if (next === 'market') setOpenedMarket(true)
    if (next === 'challenge' || next === 'arena' || next === 'market') dispatch({ type: 'pause' })
    setPage(next)
    window.scrollTo({ top: 0 })
  }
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
  const [selectedTurn, setSelectedTurn] = useState<number | null>(null)
  const modelDialog = useRef<HTMLDialogElement>(null)
  const activeEmployee = organization.employees.find((person) => person.id === selectedId)
  const departure = simulation.departures.slice().reverse().find((record) => record.employee.id === selectedId)
  const employee = activeEmployee ?? departure?.employee
  const selectedTeam = organization.teams.find((team) => team.id === employee?.teamId)
  const headcount = organization.employees.length
  const capacity = getPositions(organization).length
  const averageFit = headcount ? organization.employees.reduce((sum, person) => sum + getCurrentFit(person), 0) / headcount : 0
  const counts = { executive: 0, manager: 0, contributor: 0 }
  for (const person of organization.employees) counts[person.role] += 1
  const latestReport = simulation.reports.at(-1)
  const observedScores = Object.fromEntries(organization.employees.map((person) => [person.id, latestReport?.observations.find((item) => item.employeeId === person.id && item.role === person.role)?.score]))
  const viewedReport = simulation.reports.find((report) => report.turn === selectedTurn) ?? latestReport
  const fitCounts = organization.employees.reduce<Record<FitBand, number>>((counts, person) => {
    counts[getFitBand(getCurrentFit(person))] += 1
    return counts
  }, { high: 0, medium: 0, low: 0 })
  const matchingCount = organization.employees.filter((person) => matchesEmployee(person, query)).length

  function resetView() {
    setSelectedId(defaultEmployee?.id ?? '')
    setQuery('')
    setSelectedTurn(null)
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
      <div className="app-body">
        <aside className="sidebar" aria-label="ワークスペースのメニュー">
          <a className="brand" href="#" onClick={e => { e.preventDefault(); navigate('arena') }} aria-label="Peter Lab ホーム">
            <img src="./favicon.svg" alt="" width="32" height="32"/>
            <span>Peter Lab</span>
          </a>
          <nav aria-label="メインメニュー">
            {['シミュレーション', '自由実験'].map((title, index) =>
              <div key={title} className="nav-group">
                <div className="sidebar-section-title">{title}</div>
                {(index === 0 ? PAGES.slice(0, 2) : PAGES.slice(2)).map(({id,label,icon: Icon}) =>
                  <button key={id} className="nav-item" aria-current={currentMenu === id ? 'page' : undefined} aria-haspopup={id === 'options' ? 'dialog' : undefined} onClick={() => navigate(id)}>
                    <Icon size={18}/>{label}
                  </button>)}
              </div>)}
          </nav>
          <details className="sidebar-context" open={window.matchMedia('(min-height: 846px)').matches}>
            <summary className="sidebar-section-title">{enterprise ? '5社比較の前提' : independent ? '自由実験の環境' : '共通の環境'}</summary>
          {enterprise ? <>
            <dl className="conditions-list">
              <div><dt>企業数</dt><dd>5社</dd></div>
              <div><dt>初期の定員</dt><dd>1,110人 / 社</dd></div>
              <div><dt>昇進制度</dt><dd>10年間固定</dd></div>
              {page === 'market' ? <>
                <div><dt>転職先</dt><dd>同じ役職</dd></div>
                <div><dt>採用の優先順</dt><dd>現職能力順</dd></div>
              </> : <>
                <div><dt>比較期間</dt><dd>40四半期</dd></div>
                <div><dt>初期の生産ペース</dt><dd>100</dd></div>
              </>}
            </dl>
          </> : <><dl className="conditions-list"><div><dt>参加企業</dt><dd>自社 + {RIVAL_STRATEGIES.length}社</dd></div><div><dt>初期の定員</dt><dd>111人 / 社</dd></div><div><dt>能力の共通性</dt><dd>ρ = {own.organization.config.correlation}</dd></div><div><dt>能力</dt><dd>入社時から固定</dd></div></dl><button className="text-link" onClick={() => navigate('policy')}>環境を設定<ArrowUpRight size={14}/></button></>}
          </details>
          <button className="model-help" aria-label="このモデルについて" onClick={() => modelDialog.current?.showModal()}>
            <BookOpen size={17}/>モデルについて
          </button>
        </aside>
        <main id="workspace" className="workspace game-workspace">
          <div hidden={page !== 'arena'}><Arena active={page === 'arena'}/></div>
          <div hidden={page !== 'market'}>{openedMarket && <MarketPlayer active={page === 'market'}/>}</div>
          <div hidden={page !== 'challenge'}>
            {openedChallenge && <Suspense fallback={<p>昇進会議を読み込んでいます…</p>}><Challenge inspect={(simulation, comparison) => {
              dispatch({ type: 'replace', simulation, comparison })
              resetView(); setActiveCompany('A'); navigate('board')
            }}/></Suspense>}
          </div>
          {!independent && <TurnPanel compact state={own} playback={playback} onAdvance={() => dispatch({type:'step'})} onReset={() => {dispatch({type:'reset'}); resetView()}}/>}
          {playback.initialError && <p role="alert" className="research-panel">{playback.initialError}</p>}
          {page !== 'board' && !independent && <div className="game-page-title"><h1>{currentPage.label}</h1></div>}
          <div hidden={page !== 'board'}><GameDashboard state={own} series={series} running={playback.running} onSelect={inspectOwn} onIndustry={() => navigate('industry')} onMath={() => navigate('math')} onSettings={() => navigate('policy')}/></div>
          <div hidden={page !== 'industry'}><IndustryPanel own={own} series={series} onAdopt={(id) => {const strategy = RIVAL_STRATEGIES.find((s) => s.id === id); if(strategy) startExperiment(own.organization.config, strategy.policy, other.policy)}}/></div>
          <div hidden={page !== 'math'}>
            <MathLab key={JSON.stringify(own.organization.config)} state={own} onApplyCorrelation={(rho) => startExperiment({...own.organization.config,correlation:rho},own.policy,other.policy)} onSettings={() => navigate('policy')}/>
            <ComparisonPanel a={own} b={other} active={activeCompany} onSelect={(company,id) => { setActiveCompany(company); if(id) {setPage('people'); selectEmployee(id)} }}/>
            <ObjectivesPanel a={own} b={other}/>
            <BatchPanel onReplay={(source,row) => {const {a,b} = replayPair(source,row);dispatch({type:'replace',simulation:a,comparison:b});resetView();navigate('board')}} experiment={{config:own.organization.config,policyA:own.policy,policyB:other.policy}}/>
          </div>
          <div hidden={page !== 'policy'}>
            <ScenariosPanel onSelect={(scenario) => {const {config,policyA,policyB}=scenario.experiment;startExperiment({...config,scenarioId:scenario.id,scenarioVersion:scenario.version},policyA,policyB)}}/>
            <ExperimentSettings expanded key={JSON.stringify([own.organization.config,own.policy,other.policy])} config={own.organization.config} policy={own.policy} policyB={other.policy} onStart={startExperiment}/>
            <BranchPanel state={simulation} company={activeCompany} running={playback.running} branch={playback.branch} a={own} b={other} onBranch={(policy) => {const {a,b} = branchCompany(simulation,policy);dispatch({type:'replace',simulation:a,comparison:b,branch:{turn:simulation.turn,outputAtBranch:simulation.totals.grossOutput,source:activeCompany}});setSelectedTurn(null);navigate('math')}}/>
          </div>
          <div hidden={page !== 'notes'} id="sharing" className="sharing-tools">
            <FilePanel playback={playback} onLoad={({a,b,branch}) => {dispatch({type:'replace',simulation:a,comparison:b,branch});resetView();navigate('board')}}/>
            <SharePanel playback={playback}/>
            <SavePanel playback={playback} onLoad={({a,b,branch}) => {dispatch({type:'replace',simulation:a,comparison:b,branch});resetView();navigate('board')}}/>
          </div>
          <div hidden={page !== 'people'}><div className="company-detail-switch"><span>観察する会社</span>{(['A','B'] as const).map((company) => <button key={company} aria-pressed={activeCompany === company} onClick={() => setActiveCompany(company)}>{company === 'A' ? '自社 A' : '比較案 B'}</button>)}</div>
          <div className="overview-row" aria-label="組織の概要">
            <section className="overview-item"><div className="overview-label"><Users size={15} />期末の在籍人数</div><div className="overview-value">{headcount}<span>人</span></div><span className={`overview-detail ${capacity > headcount ? 'vacancy-summary' : ''}`}>定員 {capacity}人 · 空席 {capacity - headcount}席</span></section>
            <section className="overview-item"><div className="overview-label"><Layers3 size={15} />階層ごとの人数</div><div className="hierarchy-metric"><strong>{counts.executive}</strong><ArrowDown size={12} /><strong>{counts.manager}</strong><ArrowDown size={12} /><strong>{counts.contributor}</strong></div><span className="overview-detail">経営職 ・ 管理職 ・ 実務担当</span></section>
            <section className="overview-item"><div className="overview-label"><GitBranch size={15} />平均の役職適合度</div><div className="overview-value">{headcount ? averageFit.toFixed(1) : '—'}<span>/ 100</span></div><span className="overview-detail">期末に在籍する社員の潜在値</span></section>
            <section className="overview-item fit-distribution"><div className="overview-label">適合度の分布<span className="tiny-label">{headcount}人</span></div><div className="distribution-bar" aria-hidden="true">{(['high', 'medium', 'low'] as const).map((band) => <span key={band} className={`fit-${band}`} style={{ width: `${headcount ? fitCounts[band] / headcount * 100 : 0}%` }} />)}</div><div className="distribution-labels">{(['high', 'medium', 'low'] as const).map((band) => <span key={band}><i className={`legend-dot fit-${band}`} />{FIT_LABELS[band]}<strong>{fitCounts[band]}</strong></span>)}</div></section>
          </div>

          <TurnoverPanel state={simulation} />
          <details className="research-panel"><summary>四半期CSVの出力</summary><p className="help-text">現在選択中の{activeCompany}社の1〜{simulation.turn}ターンを出力します。単位・欠測の定義・条件は同じ実験IDのJSONで保存できます。</p><CsvExport label="四半期CSV" disabled={simulation.turn === 0} makeBundle={(name, id) => quarterlyExport(simulation, activeCompany, name, id)} /></details>
          <HorizonPanel reports={simulation.reports} onSelect={setSelectedTurn} />
          <HistoryPanel reports={simulation.reports} selectedTurn={selectedTurn} onSelect={setSelectedTurn} />

          <div className="explorer-layout">
            <div className="organization-column">
            <section className="organization-panel" aria-label="組織の表示">
              <div className="organization-toolbar"><div className="view-switch" aria-label="表示形式"><button className={view === 'map' ? 'active' : ''} onClick={() => setView('map')} aria-pressed={view === 'map'}><Network size={15} />マップ</button><button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-pressed={view === 'list'}><List size={15} />一覧</button></div><label className="search-field"><Search size={15} /><input type="search" placeholder="社員を探す…" aria-label="社員を検索" value={query} onChange={(event) => setQuery(event.target.value)} /></label><button className="icon-button reset-button" aria-label="検索と選択をリセット" title="検索と選択をリセット（時間は戻りません）" onClick={resetView}><RotateCcw size={15} /></button></div>
              <label className="display-control">組織図の数値<select aria-label="組織図の数値" value={displayMode} onChange={(event) => setDisplayMode(event.target.value as DisplayMode)}><option value="potential">役職適合度（潜在値）</option><option value="observed">観測評価（会社に見える値）</option></select></label><div className="map-subheader"><div><span className="map-title">{activeCompany}社の組織</span><span className="subtle-separator">/</span><span>在籍 {headcount}人</span></div><span className="viewing-badge"><span />{displayMode === 'potential' ? '潜在能力を表示' : '現職の直近期の観測を表示'}</span></div>
              {query && <div className="search-status" role="status">{matchingCount}人が一致{view === 'map' ? ' · 一致する社員を強調しています' : ''}{matchingCount === 0 && '。名前・社員ID・役職をお試しください。'}</div>}
              {view === 'map' ? <OrganizationMap organization={organization} selectedId={selectedId} query={query} mode={displayMode} scores={observedScores} onSelect={selectEmployee} /> : <EmployeeList organization={organization} selectedId={selectedId} query={query} mode={displayMode} scores={observedScores} onSelect={selectEmployee} />}
              <div className="map-legend"><span>{displayMode === 'potential' ? '役職との適合度' : '観測評価 / 100'}</span><span><i className="legend-dot fit-high" />高い <small>70–100</small></span><span><i className="legend-dot fit-medium" />中程度 <small>40–69</small></span><span><i className="legend-dot fit-low" />低い <small>0–39</small></span><span className="vacant-legend">− 空席</span></div>
            </section>
            <TurnEvents report={viewedReport} organization={organization} onSelect={selectEmployee} />
            </div>

            {employee ? <EmployeeDetails state={simulation} employee={employee} team={selectedTeam} departureReason={departure?.reason} departedTurn={activeEmployee ? undefined : departure?.turn} /> : <aside className="employee-details">社員を選んで詳細を確認できます。</aside>}
          </div>

          </div>
          {!independent && <footer className="workspace-footer"><span>SEED <code>{own.organization.config.seed}</code><span className="footer-dot">·</span> MODEL v{organization.modelVersion}</span></footer>}
        </main>
      </div>
      <nav className="game-mobile-nav" aria-label="モバイルのメインメニュー">{PAGES.map(({id,short,icon:Icon}) => <button key={id} aria-current={currentMenu === id ? 'page' : undefined} aria-haspopup={id === 'options' ? 'dialog' : undefined} onClick={() => navigate(id)}><Icon size={20}/><span>{short}</span></button>)}</nav>
      <dialog ref={optionsDialog} className="model-dialog options-dialog" aria-labelledby="options-title" onClick={event => { if (event.target === event.currentTarget) optionsDialog.current?.close() }}>
        <div className="dialog-header">
          <h2 id="options-title">オプション</h2>
          <button className="icon-button" aria-label="オプションを閉じる" onClick={() => optionsDialog.current?.close()}><X size={20}/></button>
        </div>
        {OPTIONS.map(({id, label, icon: Icon, description}) =>
          <button key={id} className="option-link" onClick={() => navigate(id)}>
            <Icon size={20}/><span><strong>{label}</strong>{description}</span><ArrowUpRight size={16}/>
          </button>)}
      </dialog>
      <dialog ref={modelDialog} className="model-dialog" aria-labelledby="model-title" onClick={(event) => { if (event.target === event.currentTarget) modelDialog.current?.close() }}>
        <div className="dialog-header"><div className="dialog-icon"><SlidersHorizontal size={21} /></div><button className="icon-button" aria-label="モデルの説明を閉じる" onClick={() => modelDialog.current?.close()}><X size={20} /></button></div>
        <h2 id="model-title">モデルの前提</h2>
        <dl className="model-facts">{enterprise ? <>
          <div><dt>大企業5社の比較</dt><dd>各社は担当者1,000人、課長100人、部長10人の計1,110人で開始します。経営層は所与とし、採用・昇進・退職の対象外です。</dd></div>
          <div><dt>10部・100課の組織</dt><dd>1課は担当者10人と課長1人、1部は10課と部長1人で構成されます。担当者の生産量には直属の課長と部長の能力が影響します。</dd></div>
          <div><dt>昇進戦略と転職</dt><dd>各社は10年間同じ昇進基準を使います。企業の総合力では初期設定で転職はありません。転職を有効にすると、社員は評価、昇進の見込み、移動コストから勤務先を選びます。昇進会議と自由実験は旧規模の独立モデルです。</dd></div>
        </> : <>{page === 'challenge' && <div><dt>昇進会議は独立した市場</dt><dd>会議で選んだ能力相関・転職検討率・見込みの方式・市場シードを使います。以下のシードと相関の数値は自由実験のものです。</dd></div>}<div><dt>3つの役職と111人</dt><dd>経営職1人、管理職10人、実務担当100人。10人の実務担当に1人の管理職がつきます。社員には human-1 から始まる番号を割り当てます。</dd></div><div><dt>役職ごとに異なる適性</dt><dd>社員は3役職それぞれの潜在能力を持ちます。画面の0〜100は、その能力を変換した相対的な尺度です。</dd></div><div><dt>能力の共通性は{organization.config.correlation}</dt><dd>隣り合う役職の初期潜在能力に相関を設定しています。表示値や、この111人だけの実測相関が必ず設定値になるわけではありません。</dd></div><div><dt>同じ会社を再現するシード</dt><dd><code>{organization.config.seed}</code> を使って能力を生成しています。表示切替や社員の選択で能力・配置は変わりません。</dd></div><div><dt>期末に人が動き、翌四半期から仕事が変わる</dt><dd>期首の配置で成果を計算し、定年退職・その他の退職・内部昇進・新卒採用・企業間転職を順に処理します。1ターンは3か月です。入社・定年年齢、その他の退職年率、採用周期を設定できます。管理職の空席を上位から設定した制度で埋め、実務担当の欠員は翌期以降の採用期末に新卒で補います。</dd></div><div><dt>昇進制度と評価誤差</dt><dd>現職能力・上位職適性の観測値、両者の混合、または抽選で昇進者を選びます。観測値には設定した誤差を加えます。</dd></div><div><dt>固定能力と昇進目的の転職</dt><dd>能力と役職を保ったまま、本人の能力が最も高く評価される企業の同職の空席へ移ります。既定では候補者内の順位を比較します。能力の成長・研修・給与は扱いません。見込み指数は真の昇進確率ではありません。</dd></div></>}</dl>
        <div className="dialog-footnote">適合度はモデル内の値です。実在の社員や企業の成果を予測するものではありません。</div>
      </dialog>
    </div>
  )
}
