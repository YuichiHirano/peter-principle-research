"""Author the Japanese research manuscript from validated result tables."""
import json
import pandas as pd
from render_report import Report, OUT
from explanations import foundations, selection_theory, growth_theory, statistics

C = pd.read_csv(OUT/'cells.csv')
E = pd.read_csv(OUT/'effects.csv')
D = json.loads((OUT/'analysis.json').read_text())
M = json.loads((OUT/'manifest.json').read_text())
RUN = json.loads((OUT/'completion.json').read_text())


def effect(env, method, metric='net', month=120):
    rows = E[(E.environment == env)&(E.method == method)&(E.metric == metric)&(E.month == month)]
    assert len(rows) == 1
    return rows.iloc[0]


def cell(env, method, metric='net', month=120):
    rows = C[(C.environment == env)&(C.method == method)&(C.metric == metric)&(C.month == month)]
    assert len(rows) == 1
    return rows.iloc[0]


def value(env, method, metric='net', month=120):
    return float(cell(env,method,metric,month)['mean'])


def ci(row, scale=1000, decimals=1):
    return f"{row['mean']/scale:+.{decimals}f} [{row.low/scale:+.{decimals}f}, {row.high/scale:+.{decimals}f}]"


def pvalue(value):
    return '<0.001' if value < .001 else f'{value:.3f}'


report = Report('昇進制度・能力開発・待遇の比較実験')
notes = []

def add_notes(writer, *args):
    start = len(report.markdown)
    writer(report, *args)
    notes.extend(report.markdown[start:])

report.p('Peter Lab 技術研究レポート / 実験2026年9月14日・本文改訂9月17日 / 計算モデル1.0.0', small=True)
report.heading('要旨')
report.p('目的：ピーターの法則を手がかりに、現職実績による昇進が組織全体の成果と一致する条件を調べる。役職間能力相関、現職評価誤差、適性検査、研修、学習評価、待遇と転職を含む独自の3階層モデルを用いた。')
report.p('方法：アプリと同じ計算関数で45環境・162制度条件セルを実行した。主実験は256シード、追加実験は128シードを共有し、28,416会社試行を各240か月計算した。36・120・240か月の85,248行を記録し、実績選抜に対するペア差を解析した。主要指標は120か月累積純成果、全351比較にHolm補正を適用した。')
report.p('結果：現職評価誤差0・能力相関ρ=0では、抽選の純成果は実績選抜より平均4.64%、適性検査は15.13%高かった。一方、ρ=1では抽選は5.13%低かった。適性検査は誤差SD=10の主実験全15環境で実績選抜を上回ったが、ρ=1・検査誤差SD=30では2.18%下回った。研修および学習評価は調べた3時点すべてで純成果が減少した。専門職制度は転職率を下げたが、手当・給与の増加が純成果に与える影響は施策で異なった。')
report.p('結論：このモデルの範囲では、昇進先適性の情報価値、現場から抜ける能力の機会費用、能力形成の時間費用を分ける必要がある。抽選・適性検査・研修・待遇のいずれも無条件の最適制度とはいえない。推定区間は固定モデル内のMonte Carlo誤差であり、現実企業への一般化の不確実性を表さない。')
report.heading('研究の位置づけ')
report.p('Pluchinoら[1]は階層組織の計算モデルで昇進方法を比較した。Bensonら[2]は企業の販売職データを用い、現職実績に基づく昇進と管理職としての適合のトレードオフを分析した。本研究はこれらに着想を得た独自モデルの感応度分析であり、論文[1]の厳密な再現でも、論文[2]の企業データに基づく推定でもない。')
report.p('キーワード：ピーターの法則、エージェントベースモデル、共通乱数、Monte Carlo、昇進、人的資本、転職', small=True)

add_notes(foundations)

report.section('1. 組織モデルと計測対象')
report.table(['項目','モデル上の定義'],[
    ['構成','経営1席・管理10席・実務100席。111席を固定。初期配置は能力と独立。'],
    ['能力','各人に実務・管理・経営の3能力。潜在正規変数をロジスティック変換して0-100にする。'],
    ['成果','実務能力×実務時間×管理職倍率×経営職倍率×仕事の運を実務担当について合計。'],
    ['基本給与','月額：実務20・管理35・経営60。採用1人40、適性検査1候補・1空席につき1。'],
    ['人材移動','自然退職は年6%相当。月末に昇進し、実務欠員は翌月末に採用、次月から稼働。'],
    ['純成果','累積実成果－給与－採用費－適性検査費－研修費。単位はモデル上の成果単位。'],
    ['転職','社外オファーの期待満足度、待遇、希望と転職負担から承諾を決定。'],
], widths=[1,4])
report.p('月初の配置で成果・観測評価・給与・満足度を計算し、退職、昇進、専門職認定、採用、能力成長の順に処理する。新しい能力と役職は翌月の成果へ反映される。管理職の現職評価には配下の能力と欠員も含まれ、本人の管理能力そのものではない。')
report.p('平均適合度と満足度は期末在籍者の値である。高能力者転職率は「入社時の実務能力が理論上位20%」の固定分類に対する退職数÷人月×100で、年率や入社コホートの離職確率ではない。給与内訳の手当を純成果から再び差し引く二重計上はしない。')
report.p('他社は同じ初期条件から別々に計算される。定員や市場規模の成長、他社からの直接的な引き抜き、需要の奪い合いは含まない。「成長」は能力・成果の変化を指す。モデル式と既定値の完全な定義はリポジトリのdocs/model.mdにある。')

add_notes(selection_theory)
add_notes(growth_theory)

report.section('4. 実験設計')
report.p('Morrisら[3]のADEMPに沿い、目的（Aims）、データ生成機構（Data-generating mechanisms）、推定対象（Estimands）、比較方法（Methods）、評価指標（Performance measures）の5項目を明示した。ADEMPは実験計画を整理する枠組みで、検定手法の名前ではない。本実行前に全設定・試行数・ソースハッシュをmanifest.jsonへ保存した。これは外部サービスへの事前登録ではない。パイロットは実行時間と計算一致のみの確認に使い、本標本に含めていない。')
report.table(['系統','変更する条件','制度セル','n/セル'],[
    ['主実験','ρ=0,0.25,0.5,0.75,1 × 現職誤差SD=0,15,30。実績・抽選・適性・混合。','60','256'],
    ['評価窓','ρ=0,0.5,1 × 現職誤差0,20。仕事の運20%。1・3・12か月評価。','18','128'],
    ['検査精度','ρ=0,0.5,1 × 適性誤差SD=0,30。実績・適性・混合。','18','128'],
    ['研修','学習速度0.2,0.6,1.2。なし・全員現職10/20%・全員上位20%・候補上位20%。','15','128'],
    ['学習評価','整合性0,0.3,1 × 学習速度0.6,1.2。学習評価なし/50%。反応0.8。','12','128'],
    ['待遇','市場給与1.1,1.3,1.5 × 希望均等/専門重視。対照・専門手当30/0%・給与10%増。','24','128'],
    ['固定戦略','成長/市場なし・成長あり・転職市場あり。アプリの5戦略。','15','128'],
],widths=[1,3.9,.7,.7])
report.p('全社240か月を計算し、36・120・240か月を記録した。合計28,416会社試行、6,819,840会社月である。全系統で同じ256シードを共有し、追加系統は先頭128を使った。時点・制度・環境をまたぐ記録は独立ではなく、独立標本の単位は最大256のシードである。')
report.p('特記のない条件はρ=0.5、現職誤差0、仕事の運0、適性誤差10、成長OFF、社外オファー0。学習速度0.6、個人差0.3、希望は昇進・給与・専門性を各0.5とした。待遇系統では月5%のオファー、専門重視では専門性0.9・昇進0.3・給与0.5とする。値は個人ごとの希望を生成する重みであり、そのまま希望比率ではない。')
report.p('n=256/128は固定の計算資源設計であり、有意差に応じて増減していない。勝率MCSEの最大値はそれぞれ3.13/4.42パーセントポイントで、小さな政策差が実際にある場合に、それを有意と検出する確率（検出力）を保証する設計ではない。')

add_notes(statistics, effect('selection-r0-e0', 'random'))

report.section('6. 主結果：相関で変わる昇進制度の差')
report.figure('01-selection','図1. 120か月累積純成果の実績選抜との差。各点n=256。誤差棒は平均ペア差の点ごとの95% t区間。適性検査誤差SD=10、成長・転職市場なし。点を結ぶ線は条件間の補助線である。')
rows=[]
for rho in [0,.5,1]:
    for method,label in [('random','抽選'),('aptitude','適性検査')]:
        x=effect(f'selection-r{rho:g}-e0',method)
        rows.append([str(rho),label,ci(x),f'{x.relativePct:+.2f}%',f'{x.winRate*100:.1f}%',pvalue(x.p_holm)])
report.table(['ρ','制度','純成果差 [95%区間]','相対差','勝率','補正p'],rows,widths=[.5,1,2.3,.8,.7,.8],caption='表1. 現職評価誤差0の代表3条件。純成果差は千成果単位。')
report.p('低相関のρ=0では抽選・適性検査とも実績選抜を上回ったが、ρ=1では抽選の平均差は負になった。ρ=0.5・誤差0の抽選差は点ごとの区間では負でも、全比較へのHolm補正後p=1.000であり、確証的な差とは扱わない。符号が変わる正確な相関閾値はこの粗い格子から推定しない。')
report.p('適性検査と混合は主実験の15環境すべてで実績選抜に対する平均差が正で、Holm補正後も差が認められた。ただしこれは誤差SD=10という検査の条件付き結果であり、適性検査と混合の直接比較を検定した結果ではない。')

report.section('7. 機序と個々の会社のばらつき')
report.figure('02-mechanism','図2. 現職誤差0・n=256。左は120か月までの実務→管理昇進者について各会社内で平均した昇進前能力。中央・右は120月末の在籍者平均。集団と測定時点は異なる。誤差棒は平均の点ごとの95%区間。')
report.p(f"ρ=0では、実績選抜の昇進者の実務能力は平均{value('selection-r0-e0','performance','promotedSource'):.2f}、管理能力は{value('selection-r0-e0','performance','promotedTarget'):.2f}だった。抽選ではそれぞれ{value('selection-r0-e0','random','promotedSource'):.2f}、{value('selection-r0-e0','random','promotedTarget'):.2f}である。実績選抜は管理能力をほぼ改善しないまま、実務能力の高い人を現場から移すという理論説明と整合する。これは結果に至る過程の記述であり、能力の流出だけを変える実験によって、その寄与を他の要因から切り分けたものではない。")
report.p('ρ=1でも、実務と管理の現職KPIは同じ能力の単純順位にはならない。管理職KPIには配下の構成と欠員が入る。120月末の経営能力は実績選抜59.97、適性検査64.81であり、能力相関だけでは会社全体の制度差が消えないことと整合する。')
report.figure('08-distribution','図3. 同じシードの会社間の120か月純成果差の経験累積分布。現職誤差0、各256組。横軸0より左は、介入制度が実績選抜を下回った会社である。')
x=effect('selection-r0-e0','random'); y=effect('selection-r1-e0','aptitude')
report.p(f"ρ=0の抽選の勝率は{x.winRate*100:.1f}%（Wilson区間{x.winLow*100:.1f}-{x.winHigh*100:.1f}%）で、平均が正でも敗れる会社がある。ρ=1の適性検査は平均差が正である一方、勝率は{y.winRate*100:.1f}%にとどまる。ρ=0の適性検査は256/256組で勝ったが、その勝率区間下限は98.5%であり、勝率100%を保証する意味ではない。")

report.section('8. 評価期間と適性検査の精度')
report.figure('03-window','図4. 120か月純成果の1か月評価との差。各点n=128。誤差棒は点ごとの95%区間。仕事の運SD=20%、成長・転職市場なし。')
report.p('評価窓を延ばす効果は、平均化による誤差低減だけでは決まらなかった。ρ=1・現職誤差0の12か月窓は+0.87%（補正p=0.011）だったが、現職誤差20の12か月窓は+0.98%でも補正p=0.381だった。その他の120か月の窓比較も補正後は有意でなく、「誤差があるほど長期評価が必ず有利」という結論は得られない。')
rows=[]
for rho in [0,.5,1]:
    for noise in [0,30]:
        x=effect(f'assessment-r{rho:g}-e{noise}','aptitude')
        rows.append([str(rho),str(noise),ci(x),f'{x.relativePct:+.2f}%',pvalue(x.p_holm)])
report.table(['ρ','適性誤差SD','適性検査の差 [95%区間]','相対差','補正p'],rows,widths=[.5,1,2.5,.9,.8],caption='表2. 適性検査の感応度。現職誤差0、n=128、120か月。差は千成果単位、検査費込み。')
report.p('ρ=1・適性検査誤差30では、適性検査の純成果は実績選抜より2.18%低くなった。主実験の精度10での優位を検査一般の優位に拡張できない。精度0は潜在能力を完全に測る理想条件だが、検査費は支払い、組織全体の将来価値を最大にする人を完全に見通す選抜ではない。')

report.section('9. 研修：能力向上と純成果を分ける')
report.figure('04-training','図5. 研修なしとの差。ρ=0.5、成長ON、n=128。各時点の平均差と点ごとの95%区間。線は36・120・240か月の記録を結び、全月の軌跡ではない。')
rows=[]
for method,label in [('performance','なし'),('current10','全員・現職10%'),('current20','全員・現職20%'),('next20','全員・上位20%'),('candidate20','候補・上位20%')]:
    rows.append([label,f"{value('training-l0.6',method,'contributorAbility'):.2f}",f"{value('training-l0.6',method,'gross')/1000:.1f}",f"{value('training-l0.6',method,'trainingCost')/1000:.1f}",f"{value('training-l0.6',method)/1000:.1f}"])
report.table(['研修','実務能力','実成果','研修費','純成果'],rows,widths=[1.8,.8,.9,.8,.9],caption='表3. 学習速度0.6・120か月の平均。能力は期末、他は累積・千成果単位。研修なしにも仕事経験による成長がある。')
report.p('全員現職研修20%で期末実務能力は67.77から74.80へ上がったが、純成果は505.7千から325.4千へ減った。累積実成果そのものが低下し、研修費を除いても対照には届かない。差を研修の直接費用だけで説明できない。')
report.p('学習速度3水準×研修4制度の全条件で、評価した36・120・240か月の平均純成果差は負で、全128組の差も負だった。240か月時点でも費用回収は確認できない。上位職研修の対象を候補に絞ると全員研修より損失は小さいが、対照は上回らなかった。')
report.p('これは研修一般の無効性を示す結果ではない。仕事経験だけでも成長する対照、実務時間に比例する成果、全階層の仕事時間減少、上限能力、固定の4倍研修効率と費用を組み合わせた本モデルの結果である。より低い研修割合や停止時期の最適化は試していない。')

report.section('10. 学習評価：整合性だけでは回収できない')
report.figure('05-incentives','図6. 学習を評価の50%にした制度と実務のみ評価との差。反応0.8、研修なし、n=128。誤差棒は点ごとの95%区間。各期間は同じ会社の途中時点である。')
rows=[]
for alignment in [0,.3,1]:
    env=f'incentives-l0.6-a{alignment:g}'; x=effect(env,'learning50')
    rows.append([str(alignment),f"{value(env,'learning50','contributorAbility'):.2f}",f"{value(env,'learning50','kpi'):.2f}",ci(x),f'{x.relativePct:+.2f}%'])
report.table(['整合性η','実務能力','KPI','純成果差 [95%区間]','相対差'],rows,widths=[.7,.8,.7,2.5,.9],caption='表4. 学習速度0.6、120か月。対照の期末実務能力67.77、KPI59.09、純成果505.7千。差の単位は千成果単位。')
report.p('η=0.3では能力は対照よりわずかに高い68.21になったが、純成果は34.14%減少した。η=1でも能力73.61に対し純成果は23.82%低く、240か月時点でも22.18%低かった。能力の成長速度が改善する閾値η>0.25と、会社全体の純成果の改善条件は一致しない。')
report.p('理論式ではKPIに8ポイント加算されるが、実行結果の120か月KPIは学習速度0.6の全η条件で対照59.09を上回らなかった。ここで「KPIだけ上がった」と記述するのも誤りである。実務時間の減少と上司効果の低下が、指標加算を相殺した。')
report.p('本実験は学習評価割合50%・反応0.8を固定した感応度分析である。穏やかな誘因、段階的導入、学習効果の役職横断波及、学習評価と昇進制度を組み合わせたときの効果が単独効果の和から変わること（相互作用）までを最適化したものではない。')

report.section('11. 待遇：転職抑制と給与費の分解')
report.figure('06-retention','図7. 120か月の実績選抜との差、n=128。上段は純成果、下段は高能力者転職率。率は人数/人月×100で、縦軸はその差（ポイント）。負の率差は転職抑制。誤差棒は探索的な点ごとの95%区間。')
rows=[]
for method,label in [('specialist','専門職・手当30%'),('recognition','専門職・手当0%'),('salary110','給与10%増')]:
    x=effect('retention-p1.3-specialty',method)
    rows.append([label,ci(x),f"{effect('retention-p1.3-specialty',method,'highRate')['mean']:+.3f}",f"{effect('retention-p1.3-specialty',method,'satisfaction')['mean']:+.2f}",f"{effect('retention-p1.3-specialty',method,'payroll')['mean']/1000:+.1f}"])
report.table(['施策','純成果差 [95%区間]','転職率差','満足度差','給与差'],rows,widths=[1.5,2.3,.8,.8,.8],caption='表5. 社外給与1.3倍・専門性重視。純成果/給与差は千成果単位、率はポイント、満足度は0-100尺度。')
report.p('専門職・手当30%は純成果を4.09%増やし、高能力者転職率を1.47から0.94へ下げた。実成果増15.2千に対し給与増は5.3千だった。一方、給与10%増は高能力者転職率と満足度を改善しても、実成果増5.0千より給与増29.2千が大きく、純成果は8.89%減った。')
report.p('手当0%の専門職が純成果で良好なのは、認定だけで専門性効用を上げる仮定も含む。肩書だけの施策を実務へ推奨する根拠ではない。認定の運用費用や信用の低下は未実装である。')

report.section('12. アプリの5戦略と目的の違い')
report.figure('07-bundles','図8. アプリの固定5戦略の120か月累積純成果。n=128。誤差棒は各制度平均の95%区間で、ペア差の区間ではない。対照はMERITと同じ実績選抜。')
report.table(['戦略','施策'],[
    ['MERIT','実績選抜。追加投資なし。'],['NOVA','適性検査選抜、評価窓3か月。'],
    ['GROVE','全員現職研修20%、実績50%・成長推定50%、評価窓12か月。'],
    ['CRAFT','実績選抜、評価65以上で専門職、手当30%、実績連動報酬10%。'],
    ['CHANCE','候補から抽選。'],
],widths=[1,4])
report.p('NOVAの標本平均純成果は3環境とも5戦略中で最も高く、MERITに対する差は成長・市場なしで+7.12%、成長ありで+4.21%、市場ありで+17.20%だった。これを、未検証の制度も含めた最適解や他の4戦略すべてへの同時有意差とは呼ばない。')
report.p('成長ありのCRAFTは純成果でMERITより5.86%低い一方、期末満足度は63.00でMERITの58.52より高かった。市場ありのCRAFTの純成果差+1.63%は点ごとの区間では正でも、補正p=0.411である。「満足度が高い」「平均純成果が高い」「補正後にも差がある」は別の主張である。')
report.p('GROVEは成長ありでも純成果が低かった。成長OFFの環境では研修が費用と時間だけを使い、能力が増えないため、一層不利になる。この比較には複数の施策が混在しており、成長推定を昇進に使うこと単独の効果は識別しない。')

report.section('13. 推定精度と解釈上の限界')
report.p(f"全351純成果比較のうち、Holm補正後5%水準で正の差が{D['significantHolmPositive']}件、負の差が{D['significantHolmNegative']}件だった。この件数は効果のある実社会施策の数ではない。共通シード・重複条件・途中時点を含む相関した比較であり、仮説の数を独立実験数と数えない。")
report.p(f"平均差のMCSEは中央値{D['medianNetMCSE']:,.0f}、最大{D['maxNetMCSE']:,.0f}成果単位だった。ペア化による分散減少率は比較間中央値{D['medianPairedVarianceReduction']*100:.1f}%だった。これは第5.8節で定義した分散減少率の実測値で、すべての条件に同じ効果を保証しない。")
report.p('t区間が0を除外する比較について、ブートストラップ区間が0をまたぐという食い違いはなかった。ただし両手法が同じシード標本に依存し、これは区間の真の被覆率を検証したことではない。勝率や個別結果の分布も同じ標本に関する推定である。')
report.heading('外的妥当性：現実企業への一般化の限界')
report.p('第一に、成果倍率、能力分布、給与、研修効率、満足度、転職閾値は説明用の係数で、企業データに較正していない。狭い区間は固定モデル内の計算精度を意味し、構造不確実性を解消しない。特に研修が全条件で不利な結果は、実社会の研修一般よりも、現在の費用・成長・時間の関係を点検する材料になる。')
report.p('第二に、固定111席、負でない能力相関、固定自然退職率、有限の政策格子を対象とした。定員拡大、景気、チーム再編、育成の外部効果、昇進競争が努力へ与える誘因は十分に表現していない。専門職の効用は制度に直接組み込まれている。')
report.p('第三に、在籍者平均の改善には選抜・退職による構成変化が入りうる。高能力者率も入社時の固定分類で、成長によって高能力になった人を新たに分類しない。分母・対象の異なる指標を同じ効果とみなせない。')
report.p('第四に、最大256シード、追加128シードの疑似乱数反復である。乱数系列の独立性を数学的に証明したものではなく、他の生成器への頑健性は未確認である。条件格子外の最適化や小差の識別には追加設計が必要である。')

report.section('14. 結論・再現性・参考文献')
report.p('固定モデルの比較から得られる結論は、現職実績を正確に測ること、昇進先の適性を測ること、組織全体の純成果を高めることを分ける必要がある、という点にある。低相関では現場の能力流出、高相関では予測情報、能力開発では時間費用、待遇では転職抑制と給与費が政策差を左右した。')
report.p('研修の有利な条件や制度の最適値は今回見つかっていない。次の研究では研修の割合・期間・効率・費用を別々に変え、感応度を調べることが必要である。現実への適用には成果と費用の尺度、昇進・退職・学習の実データによる較正が別途必要になる。')
report.heading('再現性')
report.p(f"実行基点はGit {M['sourceCommit'][:7]}、モデル{M['modelVersion']}。Apple M4 Pro、4計算Worker、Node v25.6.1で{RUN['invocationSeconds']/60:.2f}分。全結果と設定・ソースハッシュを保存した。生データのSHA-256は以下のとおり。",small=True)
report.p(RUN['rawSha256'],small=True)
report.p('research/peter-lab-2026-09/に本文、計画、全比較CSV、圧縮JSONL、生データ検査結果、8点のPNG/SVGを同梱した。npm run research:verify / research:plan / research:runで計算を再現し、Pythonのanalyze.pyとreport.pyで解析・本文・PDFを再生成できる。環境の依存バージョンはrequirements.txtに固定した。',small=True)
report.p('replay/の4つの開始条件JSONは、120か月の平均差に最も近いシードを選んだ再現例である。アプリの「実験ノート → JSONの入出力」から読み込める。例示シードの結果は平均効果の根拠として使っていない。',small=True)
report.page()
report.heading('参考文献')
report.reference(1,'Pluchino, A., Rapisarda, A., & Garofalo, C. (2010). The Peter Principle Revisited: A Computational Study. Physica A, 389(3), 467-472. doi:10.1016/j.physa.2009.09.045','https://arxiv.org/abs/0907.0455')
report.reference(2,'Benson, A., Li, D., & Shue, K. (2019). Promotions and the Peter Principle. Quarterly Journal of Economics, 134(4), 2085-2134. doi:10.1093/qje/qjz022','https://academic.oup.com/qje/article/134/4/2085/5550760')
report.reference(3,'Morris, T. P., White, I. R., & Crowther, M. J. (2019). Using simulation studies to evaluate statistical methods. Statistics in Medicine, 38(11), 2074-2102. doi:10.1002/sim.8086','https://doi.org/10.1002/sim.8086')
report.reference(4,'Holm, S. (1979). A Simple Sequentially Rejective Multiple Test Procedure. Scandinavian Journal of Statistics, 6(2), 65-70.','https://www.jstor.org/stable/4615733')
report.reference(5,'Efron, B. (1979). Bootstrap Methods: Another Look at the Jackknife. Annals of Statistics, 7(1), 1-26. doi:10.1214/aos/1176344552','https://doi.org/10.1214/aos/1176344552')
report.reference(6,'Peter, L. J., & Hull, R. (1969). The Peter Principle. William Morrow. 原著書誌および2009年HarperCollins版の紹介を確認。','https://books.google.com/books/about/The_Peter_Principle.html?id=1sSW4yJeQw8C')
report.reference(7,'Wilson, E. B. (1927). Probable Inference, the Law of Succession, and Statistical Inference. Journal of the American Statistical Association, 22(158), 209-212. doi:10.1080/01621459.1927.10502953','https://doi.org/10.1080/01621459.1927.10502953')
print(report.save())
(OUT/'theory.md').write_text('# 数学的背景と統計手法の定義\n\n本文の第0・2・3・5節と同じ内容から生成した。数式番号は本文と共通。参考文献番号は[本文の参考文献](report.md#参考文献)を参照。PDF・HTMLには組版済みの数式を収録する。\n\n' + '\n'.join(notes))
(OUT/'equations.json').write_text(json.dumps(report.equations, ensure_ascii=False, indent=2) + '\n')
