"""Results-first staged report; all mathematical and statistical methods are appendices."""
import json
import sys
from pathlib import Path
import pandas as pd
from analyze import OUT, ROOT, condition_id
from figures import make_figures, LABELS
sys.path.append(str(Path(__file__).resolve().parents[1]))
from render_report import Report

PDF = ROOT / 'output/pdf/peter-lab-research-2026-09.pdf'


def main():
    manifest = json.loads((OUT / 'manifest.json').read_text())
    analysis = json.loads((OUT / 'analysis.json').read_text())
    cells = pd.read_csv(OUT / 'cells.csv'); effects = pd.read_csv(OUT / 'effects.csv')
    primary = pd.read_csv(OUT / 'primary-contrasts.csv')
    assert len(primary) == 46 and analysis['rows'] == 15360
    make_figures()
    def cell(metric, rho, noise=0, policy='performance', exit=False, threshold=0, window=1, month=120):
        key = condition_id(rho, noise, policy, exit, threshold, window)
        return cells[(cells.condition == key) & (cells.month == month) & (cells.metric == metric)].iloc[0]
    def mean(*args, **kwargs): return float(cell(*args, **kwargs)['mean'])
    def effect(stage, rho, label, metric='capacity', month=120):
        return effects[(effects.stage == stage) & (effects.rho == rho) & (effects.label == label) & (effects.month == month) & (effects.metric == metric)].iloc[0]
    def pval(x): return f'{x:.2e}' if x < .001 else f'{x:.3f}'
    r = Report('ピーターの法則から過小評価による転職へ', output_dir=OUT, pdf_path=PDF,
               header='Peter Lab | 段階別研究 staged-1.0 | 2026-09-26',
               subject='3,840 single-company trajectories; exact assignment benchmarks; staged undervaluation exit experiments')
    r.p('日本語技術研究レポート / 2026年9月26日')
    r.heading('要旨')
    r.p('現職で高い評価を得た人を昇進させることは、会社全体で能力を最も生かす配置につながるだろうか。本稿は、他社のない単一企業から出発し、職務間の能力相関、過小評価された社員の転職、評価期間と転職判断の条件を順に加えて検証する。社員の能力は固定し、給与・学習・研修は扱わない。')
    x = effect(2, .5, 'noise15')
    r.p(f'第一段階では、能力相関0の現職評価順昇進は、120か月時点で同じ社員を最適に配置した能力合計を平均{mean("gapPct", 0):.2f}%下回った。第二段階では、相関0.5・評価誤差SD15で、過小評価による即時転職を認めると、転職なしに比べ能力合計が{abs(x.relativePct):.2f}%低下した。第三段階では、評価期間と転職に必要な順位差を変えると、この低下の程度が変わった。')
    r.table(['段階', '新しく加える条件', '本文で確かめること'], [['1', '能力相関。転職・評価誤差なし', '最適配置に対してどれだけ能力を生かせていないか'], ['2', '評価誤差と、過小評価による即時転職', '評価順位どおりの昇進を続けると、人材と配置がどう変わるか'], ['3', '評価期間・転職に必要な順位差', '短期的な評価のぶれへの反応で結果がどれほど変わるか']], widths=[.4, 1.5, 2.2])
    r.p('全60条件、各64シード、240か月、計3,840企業試行を新しく実行した。本文は問い・結果・解釈を中心に置き、モデルの式、最適化の解法、転職判定、統計手法と再現手順は付録へまとめた。')
    r.p('本稿の最適配置は「同じ社員・同じ充足役職数で、現職能力合計が最大になる配置」。将来の退職まで見越した経営方針の最適解ではない。段階1-3では転職先企業をシミュレーションしない。', small=True)

    r.section('1. 能力相関だけを加える')
    r.p('ピーターの法則は、現職での成功による昇進が、必ずしも新しい職務での成功を意味しないという問題を提起する。[1] まず他社・評価誤差・自主的転職を除き、実務・管理・経営の能力がどれほど共通するかだけを変える。自然退職による空席が生じ、下の職位から昇進する会社を考える。')
    r.figure('01-correlation-optimum', '図1. 第一段階の120か月時点。左は、その時点の同じ社員・充足役職数での最適配置に対する能力合計の不足率。右は実際の能力合計。各点64試行の平均、誤差棒は点ごとの95%区間。制度ごとに在籍者が変わるため、最適値も個別に計算する。')
    r.p(f'現職評価順の不足率は、相関0で{mean("gapPct",0):.2f}%、相関0.5で{mean("gapPct",.5):.2f}%、相関1で0%だった。相関が低いと、実務が得意な人を上げても管理や経営でその能力を生かせず、最適配置から離れる。相関1では全職務の能力が同一なので、この無加重の能力合計では配置差が消える。')
    r.p('上位職適性順は、誤差なく分かる上位職能力で候補を選ぶ理想的な比較制度である。第二段階以降はこの制度と抽選を外し、現職の評価順位順の昇進に固定する。')

    r.section('1.1 上位職の能力を知っても最適にはならない')
    r.table(['相関ρ', '現職評価順の能力合計', '同じ社員の最適値', '不足率'], [[f'{rho:g}', f'{mean("capacity",rho):,.1f}', f'{mean("optimalCapacity",rho):,.1f}', f'{mean("gapPct",rho):.2f}%'] for rho in [0,.25,.5,.75,1]], widths=[.6, 1.6, 1.4, .8], caption='表1. 第一段階・現職評価順・120か月の平均。最適値は観測した配置の時点ごとの上限であり、実際にその制度を運用した軌跡ではない。')
    r.p(f'相関0で上位職適性順を使う場合にも、不足率は{mean("gapPct",0,policy="aptitude"):.2f}%残った。上位職が得意な人を選ぶだけでは、その人を現在の職務から外す損失まで最小にはできない。')
    r.heading('2人の例で見る配置の損失')
    r.table(['社員', '実務能力', '管理能力'], [['A',95,90],['B',60,80]], widths=[1,1,1])
    r.p('実務1席・管理1席なら、Aを管理職にする配置は90+60=150。Aを実務、Bを管理にすれば95+80=175となる。管理能力が最も高い人を管理に置くことと、全員の能力合計を最大にすることは一致しない。この比較では、現在の役職や昇進経路に制約のない配置を上限にしている。')
    r.p(f'初期配置も最適ではない。相関0・現職評価順の不足率は開始時{mean("gapPct",0,month=0):.2f}%から、36か月{mean("gapPct",0,month=36):.2f}%、120か月{mean("gapPct",0):.2f}%、240か月{mean("gapPct",0,month=240):.2f}%となった。120か月の不足率全体を「昇進によって新たに生じた損失」と呼ばない。')

    r.section('2. 過小評価された社員が転職する')
    r.p('次に、同じ職種内で実力の順位より評価順位が低い社員が、より高い評価を求めて転職する条件を加える。転職先の企業は表現せず、希望すれば当月に移れるとする。昇進は、退職せずに残った候補者の現職評価順位が高い順に行う。')
    r.figure('02-undervaluation', '図2. 第二段階の120か月の能力合計。両群の昇進は現職評価順位順。転職ありでは、真の現職能力順位が評価順位を少しでも上回れば退出する。誤差棒は64試行平均の点ごとの95%区間。')
    r.p('評価誤差0では実力と評価の順位が一致し、この理由による転職は全試行・全月で0だった。転職あり・なしの結果も一致する。誤差を加えると、評価の低さを理由に社員が移り、残る人と空席の数が変わる。')
    r.p(f'相関0.5では、転職ありの120か月能力合計は、転職なしに対して評価誤差SD5で{effect(2,.5,"noise5").relativePct:.2f}%、SD15で{effect(2,.5,"noise15").relativePct:.2f}%、SD30で{effect(2,.5,"noise30").relativePct:.2f}%だった。これらの大きな差は、僅かな過小評価でも毎月即座に移るという強い仮定の下での結果である。')

    r.section('2.1 人数の減少と在籍者構成を分けて見る')
    r.figure('03-retention-components', '図3. 相関0.5、現職評価順位順。左は120か月までの100在籍人月あたりの転職件数、中央は120か月末の人数、右は同時点の在籍者の平均現職能力。同じ社員の複数回退出はなく、補充された新入社員も退出し得る。誤差棒は点ごとの95%区間。')
    r.p(f'評価誤差SD15で、転職を認めた会社の期末人数は平均{mean("headcount",.5,15,exit=True):.1f}人、転職なしは{mean("headcount",.5,15):.1f}人だった。在籍者の平均現職能力も{mean("capacityPerPerson",.5,15):.2f}から{mean("capacityPerPerson",.5,15,exit=True):.2f}に下がった。能力合計の低下は、空席の増加だけでなく集団構成の変化を伴う。')
    r.p('転職先がすぐに見つかっても、元企業の採用がすぐに完了するとは置いていない。空いた実務席は翌月に補充する。退職者が元企業に残った場合の貢献を、その後も加算することはしない。')
    r.p(f'この条件の転職率は100人月あたり{mean("exitRate",.5,15,exit=True):.2f}件。これは現実の離職率の予測ではない。順位差の閾値0と毎月の即時転職により、評価誤差が小さくても多数が退出し得るというモデルの性質を示している。')

    r.section('3. 評価期間と転職判断の条件を加える')
    r.p('第三段階では、評価誤差をSD15に固定し、評価を1・3・12か月で平均する場合と、転職に必要な順位差を0・10・20ポイントとする場合を比較する。昇進にも転職判断にも同じ評価平均を使う。')
    r.figure('04-threshold-window', '図4. 相関0.5、評価誤差SD15。120か月の能力合計、累積の転職件数/100人月、最適配置に対する不足率。順位差の閾値が大きいほど、わずかな過小評価では転職しない。各点64試行、誤差棒は点ごとの95%区間。')
    r.p(f'閾値0のまま評価期間を1から12か月にすると、能力合計は{effect(3,.5,"d0-w12").relativePct:+.2f}%、転職率は{mean("exitRate",.5,15,exit=True):.2f}から{mean("exitRate",.5,15,exit=True,window=12):.2f}件/100人月に変わった。小さな順位差にも反応するため、平均化だけでは多数の転職が残った。')
    r.p(f'評価12か月・必要順位差20ポイントでは、能力合計は{mean("capacity",.5,15,exit=True,threshold=20,window=12):,.1f}、転職率は{mean("exitRate",.5,15,exit=True,threshold=20,window=12):.2f}件/100人月だった。これは転職を減らすルールの影響であり、真に不当な評価を許容すべきだという結論ではない。社員の厚生は計算していない。')

    r.section('3.1 指標を変えても同じ結論になるか')
    r.p('職務能力の合計では各人を1人分として足すが、既存アプリの成果では管理職・経営職が実務者の成果に倍率で影響する。ここでは同じ社員の軌跡を使い、このチーム成果も補助的に確認する。')
    r.figure('05-team-output', '図5. 第二段階で転職を認めた場合の、120か月累積値の転職なしに対する変化。左は累積職務能力、右は既存アプリのチーム成果。誤差棒は絶対ペア差の95%区間を基準平均で規格化したもの。補助的比較で、割合の厳密な区間ではない。')
    r.p(f'相関0.5・SD15では累積職務能力の差は{effect(2,.5,"noise15",metric="cumulativeCapacity").relativePct:.2f}%、チーム成果の差は{effect(2,.5,"noise15",metric="teamOutput").relativePct:.2f}%だった。効果量は指標で異なる。配置の不足率をそのまま利益や生産量の損失率とみなすことはできない。')
    r.p('線形割当で求めた最適配置は、職務能力合計についての最適解である。管理職による相乗効果を含むチーム成果の最適解を求めたものではない。後者の厳密最適化は別の問題として残る。')

    r.section('4. 各段階から分かること')
    r.heading('能力相関と配置')
    r.p('現職の高評価から上位職の高能力を期待できる程度は、職務間の能力相関による。低相関では現職評価順の昇進と最適配置の差が大きくなった。上位職の能力を直接選ぶ制度も、実務から外す損失と他の社員の配置を同時に考えなければ、全体最適にはならない。')
    r.heading('評価順位と人材流出')
    r.p('評価が正確なら、定義上の過小評価転職は発生しない。観測誤差があると、評価順位での昇進と、実力順位との比較による退出が同時に作用する。今回の即時転職条件では、会社の能力合計が大きく下がった。社員が外部で実際にどの評価や役職を得たかは検証していない。')
    r.heading('単純化の限界')
    r.p('主体は自身と同職種の全員の真の実力を知り、転職先は必ず見つかる。給与・成長・研修を除き、会社は111席の3階層に固定した。順位差が小さい社員まで毎月退出する設定は、摩擦のない極端な場合の確認である。現実の離職率や制度の最適性を直接推定する結果ではない。')
    r.p('最適配置との差だけでは、人材流出で社員集合が悪化した影響を捉えきれない。人数、平均能力、能力合計、配置不足率を併記して評価すべきである。今回の最適解は各時点の配置上限であり、採用・退職・昇進を含む長期最適化ではない。')
    r.p('具体的な競合企業の導入は、その後の段階になる。先行する5社市場研究は別の転職規則と成果指標を使うため、その結果を本稿の次の実験段階として混ぜてはいない。')

    r.section('付録A. 原理と能力モデル')
    r.heading('ピーターの法則の原典と計算研究')
    r.p('PeterとHull（1969）[1]は、階層組織では現職での成功を理由に昇進が続き、十分な能力を発揮できない役職に達するとそこで留まりやすい、という傾向を述べた。これは数学的な定理ではない。本研究はその一部を、現職能力による選抜と上位職適性のずれとして扱う。Pluchinoら[2]の昇進モデルやBensonら[3]の実証研究は背景であり、その直接的追試ではない。')
    r.p('個々の社員の状態と行動を定め、その集積を計算する方式をエージェントベースモデルという。本研究はPeter Lab 2.0の能力生成・自然退職・昇進・補充を共用し、別の企業間市場を作らず過小評価による社外退出を追加した研究版staged-1.0である。')
    r.p(r'独立な標準正規変数を $\varepsilon_0,\varepsilon_1,\varepsilon_2$ とする。添字 $c,m,e$ は実務・管理・経営である。')
    r.equation(r'Z_c=\varepsilon_0,\quad Z_m=\rho Z_c+\sqrt{1-\rho^2}\varepsilon_1', '実務と管理の潜在能力')
    r.equation(r'Z_e=\rho Z_m+\sqrt{1-\rho^2}\varepsilon_2', '経営の潜在能力')
    r.equation(r'a_r=\frac{100}{1+\exp(-Z_r)}', '0-100尺度の固定能力')
    r.p(r'隣接職務の潜在能力相関は $\rho$、実務と経営は $\rho^2$。0-100尺度へのロジスティック変換は大小関係を保つが、線形相関は保存しない。生成後の3能力は昇進や在籍期間で変わらない。')

    r.section('付録A.1 選抜の理論的背景')
    r.p(r'閾値 $b$ より高い真の実務潜在能力を持つ人を選ぶ、理想的な一段階選抜を考える。標準正規密度を $\phi$、累積分布関数を $\Phi$ とする。')
    r.equation(r'\phi(z)=\frac{e^{-z^2/2}}{\sqrt{2\pi}},\qquad \Phi(z)=\int_{-\infty}^{z}\phi(u)\,du', '標準正規の密度と分布関数')
    r.p('ある境界を超える部分だけに条件付けた分布を切断分布と呼ぶ。逆ミルズ比は次式で定める、閾値の密度と上側確率の比である。')
    r.equation(r'\lambda(b)=\frac{\phi(b)}{1-\Phi(b)},\qquad E[Z_c\mid Z_c>b]=\lambda(b)', '逆ミルズ比と選抜平均')
    r.p(r'$\phi^{\prime}(z)=-z\phi(z)$ を積分すると、閾値より上の $z\phi(z)$ の積分は $\phi(b)$ になる。これを選抜確率で割ると条件付き平均を得る。管理潜在能力の独立な残差の平均が0なので次が成立する。')
    r.equation(r'E[Z_m\mid Z_c>b]=\rho\lambda(b)', '選抜後の上位職能力')
    r.equation(r'E[Z_c-Z_m\mid Z_c>b]=(1-\rho)\lambda(b)', '職務変更による平均能力差')
    r.p('平均への回帰とは、極端な現職能力を選んでも別職務で同じだけ極端な能力になるとは限らないという性質。本人の能力が低下したわけではない。能力相関0では実務上位の選抜から平均的な管理能力の改善は得られない。')
    r.p(r'潜在尺度の観測 $X=Z_c+\tau\eta$ を標準化した $U=X/\sqrt{1+\tau^2}$ で選ぶ場合は、独立な標準正規誤差 $\eta$ の下で次式となる。')
    r.equation(r'E[Z_m\mid U>b]=\frac{\rho}{\sqrt{1+\tau^2}}\lambda(b)', '潜在尺度の観測誤差による選抜効果の減衰')
    r.p('本実験は表示尺度への誤差・切り詰め・有限候補からの選抜なので、表示誤差SD15をこの式のτ=15に代入できない。式は機序の説明であり、全軌跡の厳密解ではない。', small=True)

    r.section('付録B. 月次計算と評価')
    r.p('各社の定員は実務100、管理10、経営1。最初の役職は能力と無関係にIDで割り当てる。外部採用者も同じ能力分布から生成する。自然退職の月率は年率6%を変換した値を使う。社員IDと用途・月を鍵とする共通の疑似乱数を制度間で対応させる。')
    r.equation(r'p_{\mathrm{natural}}=1-(1-0.06)^{1/12}', '自然退職の月率')
    r.equation(r'x_{i,t}=\operatorname{clip}(a_{i,r}+\sigma\eta_{i,t},0,100)', '現職評価の観測')
    r.p('clipは範囲外の値を0または100へ切り詰める関数。ηは独立な標準正規誤差。評価期間内の、同じ社員・同じ役職で観測された値だけを平均する。新入社員や昇進者の履歴を12か月分あるものとして補わない。')
    r.equation(r'\bar x_{i,t}=\frac{1}{|H_{i,t}|}\sum_{s\in H_{i,t}}x_{i,s}', '利用可能な評価期間内の観測平均')
    r.p('Hは利用可能な観測月の集合で、現在月を含む。同じ役職の候補者から、この平均値が高い順に昇進者を選ぶ。同点は社員ID順。段階1の抽選だけは候補者から一様に選び、適性順は真の上位職能力順とする。')
    r.table(['順序', '処理'], [['1','月初人数・能力・チーム成果と評価を記録し、同職内の2つの順位を計算'], ['2','自然退職を確定。その対象以外の過小評価者を当月退職させる'], ['3','残存候補から経営、管理の順に内部昇進。同月の二重昇進なし'], ['4','前月に予約した実務者の外部採用を実行'], ['5','残った実務空席へ翌月の採用を予約し、期末状態を記録']], widths=[.35, 3.7])
    r.p('過小評価で辞めた人は昇進候補から除く。即時転職は社外への退出の即時成立であり、元企業の即時補充ではない。翌月補充という順序は結果に影響する仮定である。')

    r.section('付録C. 最適配置の定義と解法')
    r.p(r'期末の在籍者集合を $I$、3職務集合を $R$、実際に充足している職務 $r$ の席数を $n_r$ とする。社員 $i$ の職務 $r$ の能力は $a_{ir}$、割当変数 $z_{ir}$ は配置する場合1、しない場合0。')
    r.equation(r'V^*=\max_z\sum_{i\in I}\sum_{r\in R}a_{ir}z_{ir}', '職務能力合計の大域的最大化')
    r.equation(r'\sum_{r\in R}z_{ir}=1,\qquad \sum_{i\in I}z_{ir}=n_r,\qquad z_{ir}\in\{0,1\}', '社員1人1職務と充足席数の制約')
    r.p('社員と席を一対一で組み合わせ、組の得点合計を最大化する問題を線形割当問題と呼ぶ。各職務を充足席数だけ複製した正方行列を作り、SciPyのlinear_sum_assignment(maximize=True)で解く。[7] 逐次的な最高能力者の選択ではなく、全員の割当を同時に最適化する。')
    r.equation(r'V=\sum_{i\in I}a_{i,r(i)},\qquad G=100\frac{V^*-V}{V^*}', '実際の能力合計と最適配置に対する不足率')
    r.p('現配置は制約を満たす候補の一つなので、最適値は必ず実績値以上。社員集合と役職別充足数を固定し、空席を勝手に埋めない。一方、全員の配置換えと降格も許すので、昇進のみで達成可能な制度の最適解ではない。各時点の事後的な上限で、最適配置を次月のシミュレーションに戻すこともしない。')
    r.p('15,360スナップショットすべてで最適値を計算した。小規模例では全列挙と一致し、実データでは役職数保存・実績以上を検査。浮動小数点の丸めは10のマイナス8乗以下の許容で扱う。相関1では全職務能力が等しいため、同じ人数ならどの配置でも合計は同じで不足率0になる。')
    r.p('不足率はシードごとに計算して平均する。平均能力合計同士の比ではない。制度によって在籍者が違うため、最適値が低い会社ほど配置が優れているとは解釈できない。')

    r.section('付録D. 過小評価と転職の数学的定義')
    r.p('月初の同じ職種の社員を比較集団とし、評価順位は昇進にも用いる評価平均、実力順位は真の現職能力で求める。順位は高い能力・評価ほど大きくなる百分位指数で表す。')
    r.equation(r'P_i(v)=100\frac{L_i(v)+E_i(v)/2}{N_r}', '同職種内の平均順位による百分位指数')
    r.p(r'$N_r$ は本人を含む同職種人数。$L_i(v)$ は本人より低い値の人数、$E_i(v)$ は本人を含む同点人数。同点は差 $10^{-9}$ 以下とする。全員同点なら50、1人だけの経営層も50となる。')
    r.equation(r'D_i=P_i(a_{\cdot,r})-P_i(\bar x_{\cdot,t})', '実力順位と評価順位の差')
    r.equation(r'\mathrm{exit}_i=\mathbf{1}\{D_i>\delta+10^{-9}\}', '過小評価を理由とする転職判定')
    r.p('指示関数1{条件}は条件成立時1、それ以外0。δは必要な順位差で、第二段階は0、第三段階は0・10・20ポイント。自然退職対象はこの理由で重複計上しない。評価誤差0で能力が固定なら評価平均と真の能力が一致し、転職は起きない。')
    r.p('社員は同職種全員の真の能力と評価順位を知るという完全情報の仮定を置く。転職先の応募・受入・空席はモデル化せず、退出は全件成立する。外部で実際に高い評価を得たことまで仮定した成果を付与してはいない。')
    r.equation(r'\mathrm{exitRate}=100\frac{\sum_t O_t}{\sum_t H_t}', '100在籍人月あたりの転職件数')
    r.p('Oはその月の過小評価による退出数、Hは月初在籍人数。補充者も将来の対象になる。これは初期社員が一度でも退職する確率や年率ではない。')

    r.section('付録E. Monte Carlo誤差と対応比較')
    r.p('Monte Carlo法は乱数実験を繰り返し、結果の母平均などを近似する方法。有限回しか繰り返さないための推定の揺らぎをMonte Carlo誤差と呼ぶ。[4] 各セル64シードを全条件で共用し、同じシード同士の差を取る。3,840試行を独立な標本数とは数えない。')
    r.equation(r'd_i=Y_{B,i}-Y_{A,i},\qquad \bar d=\frac{1}{n}\sum_{i=1}^{n}d_i', 'シードに対応したペア差と平均差')
    r.equation(r's_d^2=\frac{1}{n-1}\sum_{i=1}^{n}(d_i-\bar d)^2,\quad \mathrm{MCSE}=\frac{s_d}{\sqrt{n}}', '標本分散とMonte Carlo標準誤差')
    r.p('MCSEは平均差の推定精度であり、1試行のばらつきや現実とモデルのずれではない。共通乱数は初期状態や用途ごとの乱数を対応させる方法。制度で社員集合や採用時点が変わると、その後の全イベントが一致するわけではない。')
    r.equation(r'\operatorname{Var}(Y_B-Y_A)=\operatorname{Var}(Y_B)+\operatorname{Var}(Y_A)-2\operatorname{Cov}(Y_B,Y_A)', '共通乱数と差の分散')
    r.equation(r'\bar d\ \pm\ t_{n-1,0.975}\frac{s_d}{\sqrt{n}}', '点ごとの95% t信頼区間')
    r.p('tはStudent t分布の97.5百分位。差が正規なら厳密で、そうでなければ平均の正規近似による区間。本稿は64反復で真の被覆率が95%になるかを別途評価していない。個別の会社の95%がこの幅に入る、という意味でもない。')
    r.p('順位や配置の完全一致などで全ペア差が同一のとき、MCSEは0。全差が0ならp値を1とする。相関1で不足率が0になることは、有限の標本からの偶然の推測ではなくモデル構造による。')

    r.section('付録E.1 BootstrapとHolm補正')
    r.p('ペアbootstrap[5]は、観測した64個のペア差から64個を復元抽出し、平均を計算する操作を繰り返す方法である。抽出添字は各回・各選択で独立かつ等確率に選び、社員や月を抽出単位にしない。')
    r.equation(r'\bar d_b^*=\frac{1}{n}\sum_{i=1}^{n}d_{J_{b,i}},\qquad J_{b,i}\sim\mathrm{Uniform}\{1,\ldots,n\}', 'ペアbootstrapの再標本平均')
    r.p('主比較46件について10,000回再標本化し、平均の2.5・97.5百分位を補助区間にする。t区間との一致は、被覆率の正しさの証明ではない。')
    r.p('帰無仮説は期待差が0。両側p値は、その仮説の下で観測以上に極端な差の統計量が出る確率であり、「差がない確率」ではない。複数検定で、少なくとも一つの真の帰無仮説を誤って棄却する確率をFWERと呼ぶ。')
    r.equation(r'\mathrm{FWER}=P(\text{at least one false rejection})', '検定族全体の第一種過誤率')
    r.p(r'Holm法[6]ではp値を昇順 $p_{(1)}\leq\cdots\leq p_{(m)}$ に並べ、次の補正値を使う。')
    r.equation(r'\widetilde p_{(k)}=\min\left(1,\max_{j\leq k}(m-j+1)p_{(j)}\right)', 'Holm補正p値')
    r.p('例えば0.01・0.03・0.20の3検定なら補正値は0.03・0.06・0.20。本稿は120か月の能力合計に対する46比較を1つの族とする。有効なp値なら検定間の独立性は不要だが、元のt近似の限界は残る。点ごとの95%区間は同時区間に変わらない。')
    r.p('36・240か月、最適配置不足率、人数・転職率・累積成果などは記述的・探索的。配置不足率は構造的に非負なので、0との差の検定で最適性を判定しない。')

    r.section('付録F. 実験計画・指標・再現')
    r.table(['段階', '条件', '主比較'], [['1','相関5水準×制度3種類','抽選 / 適性順 対 現職評価順：10比較'], ['2','相関3×誤差4×転職2','転職あり 対 なし：12比較'], ['3','相関3×必要順位差3×評価期間3。誤差SD15','各変更 対 閾値0・窓1：24比較']], widths=[.35, 1.65, 1.9])
    r.p('重複条件は共用し、60セル×64シード=3,840企業試行。各240か月、0・36・120・240月の15,360行を保存した。試行数・主時点120月・主指標能力合計・46比較を結果を見る前に固定した。外部への事前登録ではなく、Gitとmanifestへの実行前記録である。')
    r.p('能力合計Vは期末の在籍社員の現職能力の和。累積職務能力は各月初の能力合計を加える。在籍者平均はV÷人数。既存アプリのチーム成果は次式で、管理職不在の係数は0.75、経営不在は0.85。今回、仕事の運は加えない。')
    r.equation(r'y_i=a_{i,c}(0.8+0.004a_{m(i),m})(0.9+0.002a_{e,e})', '既存アプリの実務者成果')
    r.p('チーム成果は実務者のyを全月で合計する。最適配置不足率は各試行の比率の平均。条件間の成果変化率は平均ペア差÷基準平均で、両者の集計を混同しない。')
    r.p(f'計算ソース基点は{manifest["sourceCommit"][:12]}、研究版staged-1.0。原始スナップショットのSHA-256、全条件、計算ソースハッシュを保存。解析コードのハッシュはanalysis.json。Python {analysis["python"]}、依存はscripts/research/requirements.txt。')
    r.table(['コマンド（リポジトリ直下）', '用途'], [['node --import ./scripts/research/register.mjs scripts/research/staged/run.ts','実験の再実行'], ['python scripts/research/staged/analyze.py','最適配置・統計を生データから再計算'], ['python scripts/research/staged/report.py','PDF・HTML・Markdown・図を生成'], ['python scripts/research/staged/verify.py','データ・統計・PDFを照合']], widths=[2.7, 1.3])

    for stage in [1, 2, 3]:
        block = primary[primary.stage == stage]
        blocks = [block] if stage != 3 else [block.iloc[:16], block.iloc[16:]]
        for part, sub in enumerate(blocks):
            r.section(f'付録G. 主比較一覧 / 段階{stage}' + (f' ({part+1}/2)' if stage == 3 else ''))
            if stage == 1: r.p('各制度から、同じ相関の現職評価順を引いた差。誤差なし・転職なし。', small=True)
            elif stage == 2: r.p('同じ相関・誤差で、転職ありから転職なしを引いた差。labelは評価誤差SD。', small=True)
            else: r.p('同じ相関・誤差SD15で、各変更から閾値0・評価1か月を引いた差。dは順位差、wは評価期間。', small=True)
            rows = []
            for x in sub.itertuples(index=False):
                label = LABELS.get(x.label, x.label.replace('noise', 'SD '))
                rows.append([f'{x.rho:g}', label, f'{x.mean:+.1f}', f'[{x.low:+.1f}, {x.high:+.1f}]', f'{x.mcse:.1f}', pval(x.p_holm)])
            r.table(['ρ', '比較条件', '平均差', '95% t区間', 'MCSE', 'Holm p'], rows, widths=[.4, 1.25, .9, 1.9, .7, .9])
            r.p('各行n=64、120か月の職務能力合計。46比較全体でHolm補正した。区間は点ごとで、同時95%区間ではない。主比較のbootstrap区間はprimary-contrasts.csvを参照。補助指標を含む全推定はeffects.csvに保存している。', small=True)

    r.section('付録H. 参考文献')
    r.reference(1, 'Peter, L. J., & Hull, R. (1969). The Peter Principle: Why Things Always Go Wrong. William Morrow. リンクは2009年HarperCollins版の書誌と紹介。', 'https://books.google.com/books/about/The_Peter_Principle.html?id=1sSW4yJeQw8C')
    r.reference(2, 'Pluchino, A., Rapisarda, A., & Garofalo, C. (2010). The Peter Principle Revisited: A Computational Study. Physica A, 389, 467-472.', 'https://arxiv.org/abs/0907.0455')
    r.reference(3, 'Benson, A., Li, D., & Shue, K. (2019). Promotions and the Peter Principle. Quarterly Journal of Economics, 134, 2085-2134.', 'https://www.nber.org/papers/w24343')
    r.reference(4, 'Morris, T. P., White, I. R., & Crowther, M. J. (2019). Using simulation studies to evaluate statistical methods. Statistics in Medicine, 38, 2074-2102.', 'https://arxiv.org/abs/1712.03198')
    r.reference(5, 'Efron, B. (1979). Bootstrap Methods: Another Look at the Jackknife. Annals of Statistics, 7, 1-26.', 'https://doi.org/10.1214/aos/1176344552')
    r.reference(6, 'Holm, S. (1979). A Simple Sequentially Rejective Multiple Test Procedure. Scandinavian Journal of Statistics, 6, 65-70.', 'https://www.jstor.org/stable/4615733')
    r.reference(7, 'SciPy documentation. linear_sum_assignment: maximum-weight linear assignment; modified Jonker-Volgenant algorithm.', 'https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.linear_sum_assignment.html')
    r.p('過小評価で即時退出する規則、同じ在籍者に対する配置上限、段階的な条件設計は本研究の定義であり、Peterの原典が与えた数式や行動規則ではない。')
    (OUT / 'equations.json').write_text(json.dumps(r.equations, ensure_ascii=False, indent=2) + '\n')
    print(r.save())


if __name__ == '__main__': main()
