"""Build the model 2 Japanese report from complete, verified market experiments."""
import json
from pathlib import Path
import pandas as pd
from scipy import stats
from render_report import Report
from figures_v2 import make_figures, env, LABELS, METHODS, RHOS

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'research/peter-promotion-market-2026-09'
PDF = ROOT / 'output/pdf/peter-lab-research-2026-09-model-2-market.pdf'


def main():
    manifest = json.loads((OUT / 'manifest.json').read_text())
    completion = json.loads((OUT / 'completion.json').read_text())
    analysis = json.loads((OUT / 'analysis.json').read_text())
    effects = pd.read_csv(OUT / 'effects.csv')
    cells = pd.read_csv(OUT / 'cell-means.csv')
    assert manifest['modelVersion'] == '2.0.0' and analysis['holmFamilySize'] == 108
    make_figures()
    def effect(family, rho, method, metric='output', month=120, noise=0):
        return effects[(effects.environment == env(family, rho, noise)) & (effects.method == method) & (effects.metric == metric) & (effects.month == month)].iloc[0]
    def cell(family, rho, method, metric, month=120, noise=0):
        return cells[(cells.environment == env(family, rho, noise)) & (cells.method == method) & (cells.metric == metric) & (cells.month == month)].iloc[0]
    def pct(x):
        return f'{x:+.2f}%'
    def pval(x):
        return f'{x:.2e}' if x < .001 else f'{x:.3f}'
    def interval(x):
        return f'[{x["low"] / 1000:+.2f}, {x["high"] / 1000:+.2f}]'
    r = Report('固定能力と昇進目的の企業間移動\nピーターの法則の計算実験', output_dir=OUT, pdf_path=PDF,
               header='Peter Lab | 計算モデル 2.0.0 | 研究改訂 2026-09-26',
               subject='3,072 five-company market trajectories; 64 paired seeds per cell; fixed abilities and promotion-driven mobility')
    r.p(r'日本語技術研究レポート / 2026年9月26日 / 計算モデル 2.0.0')
    r.heading('要旨')
    r.p(r'現職で優秀な社員を昇進させる制度が、上位職の適性と実務人材の配置に及ぼす影響を調べた。社員は3種類の職務能力を生涯固定で持つ。給与・能力成長・研修は計算せず、社員は各社の昇進制度に照らした自分の候補者順位を比較し、最も有利な企業への移動を希望する。同じ役職の空席がある場合だけ転職が成立する。')
    r.p(r'潜在能力相関3水準、現職評価誤差2水準、転職の有無2水準、自社の昇進制度4種類について、各64シード、240か月を計算した。総計3,072市場試行、各市場5社、記録9,216行である。制度差は同じシードの市場を対応させて推定し、3時点にわたる108比較へHolm補正を適用した。')
    a = effect('selection', 0, 'aptitude'); b = effect('mobility', 0, 'aptitude')
    r.p(f'現職評価誤差なし・能力相関0で、適性重視の120か月自社累積成果は現職重視より、転職なしで{pct(a.relativePct)}、転職ありで{pct(b.relativePct)}だった。これは各環境での基準制度との差であり、転職導入だけの効果を意味しない。全環境の結果と不確実性を本文・付表に示す。')
    r.p(r'本条件では、転職の有無で適性重視と現職重視の自社成果の優劣が逆転した。個人の能力が変わらなくても、昇進による職務変更と転職による構成変化が会社の成果を変える。結論の対象はこの計算モデルであり、実在企業の最適制度を推定したものではない。')
    r.heading('本稿の読み方')
    r.p(r'第1-6節は原理・数理モデル・転職規則、第7-9節は実験設計と統計、第10-14節は結果、第15-17節は限界・再現方法・文献。付表A-Cに全108比較を掲載する。図の誤差棒は平均差の推定精度であり、1回の経営結果の予測幅ではない。')
    r.p(r'旧モデル1.0のPDFは別ファイルへ保存した。本稿の図表・数値はすべてモデル2.0で新しく計算しており、旧版の利益・給与・成長に関する結論は引き継がない。', small=True)

    r.section('1. ピーターの法則と研究対象')
    r.p(r'PeterとHullの1969年の原著[1]は、階層組織では現職での成功による昇進が続き、能力が十分に発揮できない役職に達するとそこに留まりやすい、という組織論上の傾向を述べた。これは数学の定理ではなく、すべての組織で必ず成立する自然法則でもない。')
    r.p(r'本研究では、その一部を「現在の仕事が得意な人と、上位の仕事が得意な人は一致するとは限らない」という選抜問題として定式化する。役職数は有限で、自然退職と補充が続く。無能な社員が必ず最終階層に吸収される、という過程を仮定してはいない。')
    r.p(r'Pluchinoら[2]は階層組織の計算モデルで昇進戦略を比較した。Bensonら[3]は214企業の営業職データを用い、現在の成績と管理職としての適性のずれを検討した。本稿はこれらの問題設定を参考にするが、そのモデルの直接的追試でも、実証研究の係数を使う予測でもない。')
    r.heading('エージェントベースモデルとは')
    r.p(r'社員を個別の状態と行動規則を持つ主体（agent）として表し、それらの相互作用を逐次計算する方式をエージェントベースモデルと呼ぶ。市場全体の状態を $S_t$、制度・環境の設定を $\theta$、月ごとの乱数を $U_t$ と置く。')
    r.equation(r'S_{t+1}=F(S_t,\theta,U_t)', '市場状態の月次更新')
    r.p(r'状態には社員の能力・役職・企業・評価履歴・空席・採用予約を含む。関数 $F$ は第4-6節の順序で定める。条件とシードが同じなら同じ計算結果が得られる。乱数の反復は、この規則が生む結果分布を調べるために使う。')
    r.heading('研究上の問い')
    r.p(r'第一に、職務間の能力相関と観測誤差で昇進制度の成果差はどう変わるか。第二に、社員が自分を評価する会社を選ぶと、在籍者の構成と制度差はどう変わるか。第三に、自社の成果改善は市場全体の成果改善と一致するか。')

    r.section('2. 固定能力の生成')
    r.p(r'実務・管理・経営を添字 $c,m,e$ で表す。独立な標準正規変数 $\varepsilon_0,\varepsilon_1,\varepsilon_2$ から潜在能力を生成する。標準正規分布は平均0、分散1の正規分布である。')
    r.equation(r'Z_c=\varepsilon_0,\qquad Z_m=\rho Z_c+\sqrt{1-\rho^2}\varepsilon_1', '実務と管理の潜在能力')
    r.equation(r'Z_e=\rho Z_m+\sqrt{1-\rho^2}\varepsilon_2', '経営の潜在能力')
    r.p(r'各変数の分散は1で、隣接職務の相関は $\rho$、実務と経営の相関は $\rho^2$ になる。今回の設定は $\rho=0,0.5,1$。1なら3能力は同一、0なら生成時に独立である。')
    r.equation(r'a_r=\frac{100}{1+\exp(-Z_r)},\qquad r\in\{c,m,e\}', '表示能力へのロジスティック変換')
    r.p(r'表示能力は0から100の間に収まる。ロジスティック変換とは上式の単調なS字曲線による写像である。単調変換は大小関係を保つが、非線形変換後の線形相関係数を保つとは限らない。画面や標本の能力相関と設定の潜在相関を混同しない。')
    r.heading('何が変化し、何が変化しないか')
    r.p(r'一度生成した能力ベクトルは昇進・転職後も不変である。企業の平均能力は、誰が在籍するか、どの役職を担当するかが変わるため変化する。会社の成果の上昇を、個人が学習して成長した結果とは解釈しない。新規採用者には同じ生成分布を用いる。')
    r.p(r'各社は111席（実務100・管理10・経営1）を持つ。5社は同じ初期能力ベクトルと配置から出発するが、社員IDは異なる。初期の似た社員は別人であり、転職後は同じIDと能力を保持して所属だけが変わる。')

    r.section('3. 選抜で生じる能力差の理論')
    r.p(r'まず、転職・反復昇進・有限の候補者集団を除いた一段階の理想選抜を考える。標準正規密度を $\phi$、その累積分布関数を $\Phi$ とする。')
    r.equation(r'\phi(z)=\frac{\exp(-z^2/2)}{\sqrt{2\pi}},\qquad \Phi(z)=\int_{-\infty}^{z}\phi(u)\,du', '標準正規の密度と分布関数')
    r.p(r'現職の潜在能力 $Z_c$ が閾値 $b$ を超えた人だけを選ぶ。この条件付き分布を、下側を切断した正規分布と呼ぶ。逆ミルズ比 $\lambda(b)$ は、上側確率に対する閾値での密度の比である。')
    r.equation(r'\lambda(b)=\frac{\phi(b)}{1-\Phi(b)},\qquad E[Z_c\mid Z_c>b]=\lambda(b)', '逆ミルズ比と選抜者の平均')
    r.p(r'$\phi^{\prime}(z)=-z\phi(z)$ なので、閾値から無限大まで $z\phi(z)$ を積分すると $\phi(b)$ になる。それを選抜確率 $1-\Phi(b)$ で割れば上式を得る。管理能力の独立な残差の条件付き平均は0であるため、次式が続く。')
    r.equation(r'E[Z_m\mid Z_c>b]=\rho\lambda(b)', '現職能力選抜後の管理潜在能力')
    r.equation(r'E[Z_c-Z_m\mid Z_c>b]=(1-\rho)\lambda(b)', '職務が変わったときの平均能力差')
    r.p(r'例えば上位20%を選ぶと $b\approx0.842$、$\lambda(b)\approx1.400$。相関0.5なら管理潜在能力の平均は約0.700である。「平均への回帰」は、極端な現職能力を選んでも他職務の能力が同じだけ極端にはならないという条件付き平均の性質を指す。本人の能力が時間とともに低下することではない。')

    r.section('3.1 観測誤差を含む理想化')
    r.p(r'潜在尺度の観測を $X=Z_c+\tau\eta$、$\eta$ を独立な標準正規変数とする。$\tau$ は潜在尺度での誤差標準偏差である。分散が1になるよう標準化した $U$ について、管理能力との相関は小さくなる。')
    r.equation(r'U=\frac{X}{\sqrt{1+\tau^2}},\qquad \operatorname{Corr}(Z_m,U)=\frac{\rho}{\sqrt{1+\tau^2}}', '誤差を含む観測の標準化')
    r.equation(r'E[Z_m\mid U>b]=\frac{\rho}{\sqrt{1+\tau^2}}\lambda(b)', '観測誤差がある選抜の条件付き平均')
    r.p(r'これは二変量正規分布の条件付き平均が相関係数×相手の値となることと、第3節の切断平均から導ける。観測誤差が増すと、観測の上位者を選ぶことで得られる真の管理能力の増分が薄まる。')
    r.heading('数式とシミュレーションの境界')
    r.p(r'アプリの誤差は、ロジスティック変換後の0-100尺度に加え、上下を切り詰める。したがって現職評価誤差15を、この式の $\tau=15$ と代入してはならない。候補者数も有限で、閾値ではなく最大点を選ぶ。さらに転職により候補集団が変化する。上式は仕組みの説明であり、全実験の厳密解ではない。')
    r.heading('組織成果には二つの職務が関わる')
    r.p(r'現職重視は管理職へ上げた人の実務能力が高い一方、その人を実務現場から失う。適性重視は管理職の適合を直接選びやすい。どちらが有利かは、職務間相関・管理職がチームへ与える効果・補充・転職で決まる。相関だけで一意に最適制度が決まる、という定理は主張しない。')

    r.section('4. 成果・観測・内部昇進')
    r.p(r'月の成果は、実務者の能力に管理職と経営職の係数を掛けて合計する。添字 $i$ は実務者、$m(i)$ はその直属管理職、$e$ は経営職である。今回、仕事の運による追加の揺らぎは0に固定した。')
    r.equation(r'y_i=a_{i,c}(0.8+0.004a_{m(i),m})(0.9+0.002a_{e,e})', '実務者の月次成果')
    r.equation(r'Y_t=\sum_{i\in C_t}y_i,\qquad Q_T=\sum_{t=1}^{T}Y_t', '企業の月次成果と累積成果')
    r.p(r'$C_t$ は月初に在籍する実務者集合。管理職不在時は対応係数0.75、経営職不在時は0.85を使う。$Q_T$ は任意単位の成果量で、金額・利益ではない。給与・検査費用などの差引きはない。')
    r.equation(r'x_i=\operatorname{clip}(a_{i,r}+\sigma_x\eta_i,0,100)', '現職能力の観測')
    r.equation(r's_i=w x_i+(1-w)\widehat a_{i,\mathrm{next}}', '内部昇進の選抜点')
    r.p(r'clipは区間の外を最寄りの端点に置き換える関数。上位職評価も同様に正規誤差を加えて切り詰める。現職重視は $w=1$、適性重視は0、混合は0.5。抽選は候補全員から一様に選ぶ。本実験の現職評価窓は1か月、上位職評価誤差の標準偏差は10。')
    r.p(r'処理順は、月初の成果・評価、自然退職、内部昇進、前月予約分の実務者採用、企業間転職、空席と採用予約の整合である。自然退職月率は $1-(1-0.06)^{1/12}$。内部昇進は経営、管理の順に直下の役職から選び、月内の二重昇進はしない。新配置の成果は翌月に反映する。')

    r.section('5. 社員が企業を選ぶ規則')
    r.p(r'社員は自分の全職務能力、全社の制度、各社の競争相手の能力を知るという完全情報を仮定する。完全情報とは、意思決定に使うこれらの値に未知や観測誤差がないという意味である。内部昇進時の評価誤差とは区別する。')
    r.equation(r'v_{ij}=w_j a_{i,r}+(1-w_j)a_{i,\mathrm{next}}', '社員iの企業jにおける誤差なし評価点')
    r.p(r'評価点 $v_{ij}$ は切り詰めた観測値の厳密な期待値ではなく、制度が何を評価するかの代理値である。本実験では評価点そのものではなく、次の候補者内順位の指数 $R_{ij}$ を比較する。')
    r.equation(r'R_{ij}=100\frac{L_{ij}+(E_{ij}+1)/2}{N_j+1}', '平均順位による昇進見込み指数')
    r.p(r'$N_j$ は企業jにいる同じ役職の他の社員数、$L_{ij}$ は本人より評価点が低い人数、$E_{ij}$ は同点の人数。本人が既に在籍している場合は本人を競争相手から除く。同点の許容差は $10^{-9}$。本人を加えた集団の同点順位の中央を割り当て、百分位の指数へ変換する。')
    r.table(['本人の点', '相手の点', 'L / E / N', '見込み指数R'], [['80', '20, 30', '2 / 0 / 2', '83.33'], ['80', '80, 90', '0 / 1 / 2', '33.33'], ['全員同点', '任意の人数', '0 / N / N', '50.00']], widths=[1, 1.4, 1.3, 1.1])
    r.p(r'抽選企業では能力による優劣がないため $v=R=50$ とする。経営職は上位の役職がないので $R=0$ として移動を希望しない。順位は、上位席の空きや評価誤差を含む昇進確率ではない。同じ点でも競争相手が違えば順位は変わるため、優秀な実務者が常に現職重視企業を選ぶとは限らない。')

    r.section('6. 空席を介した企業間移動')
    r.equation(r'j_i^*\in\operatorname{argmax}_{j}R_{ij}', '最も見込み指数が高い企業の選択')
    r.p(r'argmaxは関数を最大にする入力の集合を意味する。現職の企業が最大値と同点なら残留する。他社同士が最大で並ぶ場合だけシード付き一様抽選で1社を選ぶ。希望先と現職との差が閾値0を $10^{-9}$ より大きく超えると応募する。転職あり条件では、当月採用・昇進者を除く非経営職が毎月検討する。')
    r.p(r'希望先に同職の空席がなければ待機し、第2希望には移らない。受入企業は応募者の $v_{ij}$ が最大の人を選び、抽選企業は一様抽選を使う。評価点の同点は社員ID順。この採用選抜には観測誤差を加えない。')
    r.heading('月内の移動連鎖と保存則')
    r.p(r'希望先は採用処理後のスナップショットから一度だけ決める。スナップショットとは、その時点の全社状態を固定した比較用の写しである。企業処理順を毎月シード付き抽選で決め、企業内の席ID順に空席を埋める。移動元に生じた空席を別の社員が埋める連鎖を、移動がなくなるまで繰り返す。')
    r.equation(r'\sum_j I_{j,t}=\sum_j O_{j,t},\qquad \Delta N_t^{\mathrm{transfer}}=0', '転入と転出の保存則')
    r.p(r'$I,O$ は成立した転入・転出の延べ人数。1人は月1回までしか移動しないので、月初の対象人数を超える移動は起きず、有限回で終了する。市場全体の人数を変えるのは自然退職と外部採用だけである。満席企業間の循環交換は行わない。')
    r.heading('この規則が解いていないもの')
    r.p(r'移動後に競争相手が変わっても希望先を計算し直さないため、全員の移動後順位が改善する保証はない。全員の選択が落ち着いた市場均衡や、移動したい組が一つも残らない配置を求める手続きではない。内部昇進を先に処理するので、通常は実務者の空席を介した移動が中心となる。転職即昇進は扱わない。')

    r.section('7. 実験計画と推定対象')
    r.table(['項目', '固定値・比較水準'], [['潜在能力の相関', '0 / 0.5 / 1'], ['現職評価誤差 SD', '0 / 15（能力表示と同じ尺度）'], ['転職検討率', '0 / 1（月率）'], ['自社制度', '現職重視 / 抽選 / 適性重視 / 混合50/50'], ['他社4社', 'MERIT: 現職、NOVA: 適性、BLEND: 混合、CHANCE: 抽選'], ['その他の設定', '上位職誤差10、評価窓1か月、仕事の運0、順位比較、閾値0'], ['反復と期間', '各セル64シード、240か月。36 / 120 / 240か月を記録']], widths=[1, 2.6])
    r.p(r'12環境×4制度×64シード=3,072市場試行、延べ15,360企業軌跡、9,216記録行。市場内の5社は移動を介して相互依存し、独立な観測5個ではない。同じ64シードを全セルで使うため、試行総数も独立標本数ではない。')
    r.equation(r'\Delta_{e,k,T}=E[Q_{e,k,T}-Q_{e,\mathrm{performance},T}]', '環境eで自社制度kへ変えたときの期待累積成果差')
    r.p(r'主指標は120か月の自社累積成果差。36・240か月は時間方向の確認とする。制度変更に伴う他社の構成変化も含めた市場内の総効果を推定する。市場全体の累積成果や移動数・職務能力は仕組みを見る補助指標である。')
    r.p(r'条件、64反復、主指標、多重比較の範囲を本実行前にmanifest.jsonへ固定した。これはリポジトリ内の計画保存であり、外部への事前登録ではない。標本数は計算予算に基づき固定し、結果が有意になるまで追加しなかった。精度は実測のMCSEで開示する。')

    r.section('8. 共通乱数とMonte Carlo誤差')
    r.p(r'共通乱数法は、制度間で同じ初期状態や対応する乱数を使い、無関係な試行差を減らす方法である。乱数はシード・用途・月・社員IDなどから生成する。制度で社員配置が分かれると、全イベントが一致するわけではない。次の分散式から、制度間の共分散が正なら差の分散が小さくなることが分かる。')
    r.equation(r'\operatorname{Var}(Q_B-Q_A)=\operatorname{Var}(Q_B)+\operatorname{Var}(Q_A)-2\operatorname{Cov}(Q_B,Q_A)', '共通乱数による差の分散')
    r.p(r'同じ環境・時点のシード $i$ のペア差を $d_i$ とし、独立な市場シード64個の反復とみなす。独立性は疑似乱数による設計上の仮定であり、異なるシードの統計的独立性を数学的に証明したものではない。')
    r.equation(r'\bar d=\frac{1}{n}\sum_{i=1}^{n}d_i,\qquad s_d^2=\frac{1}{n-1}\sum_{i=1}^{n}(d_i-\bar d)^2', '平均ペア差と標本分散')
    r.equation(r'\operatorname{MCSE}(\bar d)=\frac{s_d}{\sqrt{n}},\qquad \bar d\ \pm\ t_{n-1,0.975}\frac{s_d}{\sqrt{n}}', 'Monte Carlo標準誤差と点ごとの95%信頼区間')
    r.p(r'Monte Carlo誤差とは、有限回の乱数実験で母平均などを近似することによる揺らぎである。MCSEは平均差の推定の標準偏差を推定する。1試行のばらつき $s_d$ とは区別する。回数を4倍にすると、同じ分散ならMCSEは約半分になる。現実とモデルのずれや係数の誤りは測っていない。[4]')
    r.p(r'$t_{n-1,0.975}$ は自由度 $n-1$ のStudent t分布の97.5百分位。区間は差が正規なら厳密で、非正規なら平均の正規近似に依存する。今回の64反復で被覆率95%を別途実証したわけではない。「95%の個別試行が入る幅」でも「仮説が95%正しい確率」でもない。')

    r.section('9. 再標本化と多重比較')
    r.p(r'ペアbootstrapは、観測した64個のペア差を復元抽出し、新しい64個の平均を計算する操作を繰り返す方法である。[5] 社員や月を独立に抽出せず、市場シードに対応する差を抽出単位とする。')
    r.equation(r'\bar d_b^*=\frac{1}{n}\sum_{i=1}^{n}d_{J_{b,i}},\qquad J_{b,i}\sim\mathrm{Uniform}\{1,\ldots,n\}', 'ペアbootstrapの再標本平均')
    r.p(r'10,000回の再標本平均の2.5・97.5百分位をbootstrap区間とする。t区間への感度を確認する補助であり、小標本や偏った分布での95%被覆を保証する手法ではない。再標本化自身にも有限回の揺らぎがある。')
    r.heading('Holm補正とFWER')
    r.p(r'各比較の帰無仮説は期待ペア差が0であること。両側t検定のp値は、その帰無仮説の下で観測以上に極端な統計量が出る確率であり、「差がない確率」ではない。FWERは、一群の検定で少なくとも一つの真の帰無仮説を誤って棄却する確率である。')
    r.equation(r'\mathrm{FWER}=P(\text{at least one false rejection})', '検定族全体の第一種過誤率')
    r.p(r'Holm法[6]は、有効なp値を昇順に並べて、小さいものから段階的に厳しさを変える。$m$ 個のp値を $p_{(1)}\leq\cdots\leq p_{(m)}$ とすると、補正p値は次式になる。')
    r.equation(r'\widetilde p_{(k)}=\min\!\left(1,\max_{1\leq j\leq k}(m-j+1)p_{(j)}\right)', 'Holmの段階的補正p値')
    r.p(r'例えば0.01・0.03・0.20の3検定なら、補正値は0.03・0.06・0.20となり、5%水準では最初だけを棄却する。本研究の検定族は12環境×3制度差×3時点=108比較。時点を分割して補正を弱めない。有効なp値なら検定間の独立性は不要だが、本稿のt近似の限界は残る。点ごとの95%区間自体が同時区間になるわけではない。補助指標は探索的とする。')

    r.section('10. 自社の累積成果差')
    r.figure('01-policy-effects', '図1. 120か月の現職重視に対する自社累積成果差。各点64ペア。誤差棒は絶対差の点ごとの95% t区間を、観測した基準平均で割った表示。割合そのものの厳密な信頼区間ではない。線は条件間の視認を助けるもので、中間の相関での結果を推定しない。')
    r.p(r'転職なしでも自然退職と新規採用は続く。転職あり条件では、各制度の市場内で社員が移動する。したがって上下のパネルの差には、同じ制度を持つ自社だけでなく、競合企業の構成変化の影響も含む。')
    r.p(r'縦軸は「平均ペア差÷現職重視の平均成果×100」。各試行の比率の平均ではない。正なら自社の成果が増え、負なら減る。制度間の標本平均順位だけから、未検証の制度を含めた最適性を主張しない。')

    r.section('11. 相関別の制度比較')
    rows = []
    for family in ['selection', 'mobility']:
        for rho in RHOS:
            rows.append(['なし' if family == 'selection' else 'あり', f'{rho:g}'] + [pct(effect(family, rho, m).relativePct) for m in METHODS])
    r.table(['転職', '相関ρ', '抽選', '適性重視', '混合'], rows, widths=[.7, .7, 1.1, 1.1, 1.1], caption='表1. 現職評価誤差0、120か月、自社成果の現職重視との差（基準平均比）。n=64ペア。区間と補正p値は付表B。')
    for family, label in [('selection', '転職なし'), ('mobility', '転職あり')]:
        values = [effect(family, rho, 'aptitude') for rho in RHOS]
        r.p(f'{label}では、適性重視の差は相関0 / 0.5 / 1の順に' + '、'.join(pct(x.relativePct) for x in values) + 'となった。' + '相関1でも上位職評価にはSD10の誤差があり、現職評価誤差0の現職重視と情報精度が同一ではない。')
    r.heading('比較できる主張の範囲')
    r.p(r'検定対象は各制度と現職重視との差である。適性重視と混合の直接差など、基準以外の制度同士の検定は計画していない。図や表で一方の平均が高くても、その2制度間の有意差とは書かない。')
    main = effects[(effects.metric == 'output') & (effects.month == 120)]
    r.p(f'120か月の36比較中、Holm補正p値が0.05未満だったのは{int((main.p_holm < .05).sum())}比較。全3時点108比較では{analysis["holmRejected"]}比較だった。棄却できなかった比較は同等性の証明ではなく、この反復数と検定では0との差を識別できなかったことを示す。')

    r.section('12. 在籍者構成と人材移動')
    r.figure('02-composition', '図2. 120か月末の在籍者の平均職務能力。現職評価誤差0。各点64市場の平均、誤差棒は点ごとの95% t区間。実務者と管理職では縦軸範囲が異なる。')
    r.p(r'ここで変化するのは集団の平均であり、個人の能力ではない。内部昇進は現職の人材を別の役職へ配置し、転職は各社の候補集団を変える。両方の作用が重なるため、期末の管理能力だけで240か月分の成果差全体を説明することはできない。')
    merit = cell('mobility', 0, 'performance', 'contributorAbility')['mean']
    apt = cell('mobility', 0, 'aptitude', 'contributorAbility')['mean']
    merit_mgr = cell('mobility', 0, 'performance', 'managerAbility')['mean']
    apt_mgr = cell('mobility', 0, 'aptitude', 'managerAbility')['mean']
    r.p(f'転職あり・相関0では、現職重視の期末実務能力平均は{merit:.2f}、適性重視は{apt:.2f}。管理能力はそれぞれ{merit_mgr:.2f}、{apt_mgr:.2f}だった。適性重視の管理職は高能力でも、実務者集団の能力差が自社成果の解釈に欠かせない。これは期末集計による機序の示唆で、寄与を分離した因果分解ではない。')
    r.page()
    r.heading('転入・転出の量')
    r.figure('04-transfers', '図3. 転職あり・現職評価誤差0における、120か月の自社の累積転入・転出。64市場の平均。月をまたいだ同一人の繰り返し移動を数える延べ人数で、ユニークな社員数ではない。')
    r.p(r'受け入れ側も制度に合う応募者を選ぶため、社員の希望だけでは転職は成立しない。自社の転入と転出が等しい必要はないが、市場内の全社合計では一致する。希望件数はこの図に含めない。')
    r.equation(r'\mathrm{rate}=100\frac{\sum_t O_t}{\sum_t H_t}', '在籍人月を分母とした転出率')
    r.p(r'$H_t$ は月初在籍人数。率は100人月あたりの移動件数で、一度でも転職する確率や年率ではない。高能力者は入社時実務能力が理論上位20%（約69.88以上）という固定分類で、移動後も変わらない。解析CSVのhighRateはこの集団の対応する在籍人月を分母にする。会社別率の64試行平均と、人月を全試行で合算した率は一般に一致しない。')

    r.section('13. 自社の改善と市場全体')
    r.figure('03-market-effects', '図4. 転職あり・現職評価誤差0・120か月の制度差。左は自社、右は5社合計。それぞれの現職重視市場の平均で規格化しているため、百分率の分母は異なる。市場合計の区間は探索的な点ごとの95% t区間。')
    rows = []
    for rho in RHOS:
        own = effect('mobility', rho, 'aptitude'); market = effect('mobility', rho, 'aptitude', 'marketOutput')
        rows.append([f'{rho:g}', pct(own.relativePct), pct(market.relativePct), f'{market["mean"] / 1000:+.2f}'])
    r.table(['相関ρ', '適性重視: 自社差', '適性重視: 市場合計差', '市場差（千成果単位）'], rows, widths=[.6, 1.3, 1.5, 1.4])
    r.p(r'相関0では、適性重視へ変えた自社の成果は低下する一方、市場5社の成果合計は増えるという符号の違いが観測された。自社の指標だけで制度を評価する場合と、市場合計を目的にする場合で判断が異なり得る。市場合計についての区間は多重比較補正を施していない探索的結果である。')
    r.p(r'自社制度を変えると、他社の社員構成も変わる。自社への人材移動で成果が増えても、その一部は他社からの再配分であり得る。市場成果の正負は補助的な所見で、個々の競合企業の成長率を測った結果ではない。市場成果には自社も含める。')

    r.section('14. 時間と推定精度')
    r.figure('05-time', '図5. 転職あり・現職評価誤差0での36 / 120 / 240か月の自社累積成果差。各点64ペア。誤差棒は点ごとの95% t区間の規格化表示。時点間は同じ軌跡のため相関する。')
    primary = effects[effects.metric == 'output']
    halfpct = 100 * (primary.high - primary['mean']) / primary.baselineMean
    r.p(f'全108比較の95%区間の半幅は、基準平均比で最小{halfpct.min():.2f}、中央値{halfpct.median():.2f}、最大{halfpct.max():.2f}ポイントだった。これは実際に達成した推定精度であり、すべての小差を判別できるという保証ではない。')
    mismatch = int((((primary.low > 0) | (primary.high < 0)) != ((primary.bootstrapLow > 0) | (primary.bootstrapHigh < 0))).sum())
    r.p(f't区間とbootstrap区間で「0をまたぐか」の判定が異なった比較は{mismatch}/108だった。同じデータを使う2手法の一致は、真の被覆率95%の証明ではない。全区間はCSVに保存した。')
    x = effect('mobility', 0, 'aptitude')
    r.p(f'例として転職あり・相関0・評価誤差0の適性重視では、平均差{x["mean"] / 1000:+.2f}千成果単位、MCSE {x.mcse / 1000:.2f}千、t区間{interval(x)}千。64ペア中の勝率は{x.wins * 100:.1f}%だった。勝率はこの64シードにおける記述値で、平均差の信頼区間とは別の推定対象である。')

    r.section('15. 解釈上の限界')
    r.heading('順位の代理指標と情報の理想化')
    r.p(r'昇進見込みは、真の昇進確率・昇進待ち時間・空席発生率を求めたものではない。抽選の50も実際の50%の昇進確率を意味しない。全候補の能力を知り、採用側も誤差なく能力を評価する仮定は強い。順位比較と評価点比較の感度分析は本研究に含めていない。')
    r.heading('転職ルールと組織構造')
    r.p(r'会社は5社、各111席、役職は3段階に固定した。最良企業に空席がなければ待ち、月内は希望先を変えない。企業の処理順は無作為化しているが、空席の連鎖を逐次処理する方式自体への依存は残る。最終配置で全員の希望が満たされる保証はない。')
    r.p(r'昇進を転職より先に行い、翌月の採用も転職より先に行う。したがって観測される市場流動性は、この処理順と空席制約の下での値である。給与、費用、技能形成を除外したため、インセンティブによる努力や所得・厚生への影響は評価できない。')
    r.heading('統計と外的妥当性')
    r.p(r'64シードの疑似乱数実験であり、独立な実在企業64社のデータではない。初期状態を企業間でそろえた影響、他の生成器、負の能力相関、制度重みの連続的最適化、年齢構造は未検証である。t検定は近似で、Holm補正は誤ったモデル仮定を正してはくれない。')
    r.p(r'主指標の成果量、補助の適合度・移動率は異なる目的を測る。一つの指標で高い制度を「最も優れた組織設計」と一般化せず、どの環境と目的の下で差が出たかを特定する。現実への適用には実測データでの検証が必要である。')

    r.section('16. 再現方法と版の管理')
    r.p(f'実験ID: {manifest["studyId"]}。計算ソース基点: {manifest["sourceCommit"][:12]}。モデル2.0.0、Node {manifest["nodeVersion"]}、Python {analysis["python"]}。初期シード系列: {manifest["masterSeed"]}。')
    r.table(['ファイル・コマンド', '用途'], [['manifest.json', '実行前の環境・制度・反復・ソースSHA-256・解析計画'], ['completion.json / raw.jsonl.gz', '実行完了記録と生データ。SHA-256で同一性を検査'], ['effects.csv / output-contrasts.csv', '全補助指標のペア差 / 成果の全108比較'], ['cell-means.csv / analysis.json', '各セルの平均と区間 / 件数・解析コードのハッシュ'], ['npm run research:verify', '通常計算と省メモリ計算・ブラウザ用集計の照合'], ['npm run research:run', '計算。ソース・条件一致時のみキャッシュを再利用'], ['python scripts/research/analyze.py', '生データの充足を検査して統計量を再計算'], ['python scripts/research/report_v2.py', '図表とPDF・Markdown・自己完結HTMLを再生成'], ['python scripts/research/verify_report_v2.py', 'ソース・統計・PDF・掲載比較の整合を検査']], widths=[1.6, 2.2])
    r.p(r'Python依存はscripts/research/requirements.txtで固定する。PDF本文は日本語フォント、表示数式は埋込STIXフォントで描画し、HTMLには数式SVGと図PNGを埋め込む。数式一覧はequations.json。外部CDNに依存しない。')
    r.p(r'生データSHA-256: ' + completion['rawSha256'], small=True)
    r.p(r'計画は全シミュレーションTSソースをハッシュ保存している。解析と作図はPythonで実行し、解析コードのハッシュはanalysis.jsonに保存する。再現時にソースが異なる場合は既存study IDを流用せず、別の実験として記録する。')

    r.section('17. 参考文献')
    r.reference(1, 'Peter, L. J., & Hull, R. (1969). The Peter Principle: Why Things Always Go Wrong. William Morrow. リンクは2009年HarperCollins版の出版社提供紹介と書誌。', 'https://books.google.com/books/about/The_Peter_Principle.html?id=1sSW4yJeQw8C')
    r.reference(2, 'Pluchino, A., Rapisarda, A., & Garofalo, C. (2010). The Peter Principle Revisited: A Computational Study. Physica A, 389(3), 467-472. doi:10.1016/j.physa.2009.09.045', 'https://arxiv.org/abs/0907.0455')
    r.reference(3, 'Benson, A., Li, D., & Shue, K. (2019). Promotions and the Peter Principle. Quarterly Journal of Economics, 134(4), 2085-2134. doi:10.1093/qje/qjz022. NBER版 Working Paper 24343.', 'https://www.nber.org/papers/w24343')
    r.reference(4, 'Morris, T. P., White, I. R., & Crowther, M. J. (2019). Using simulation studies to evaluate statistical methods. Statistics in Medicine, 38(11), 2074-2102. doi:10.1002/sim.8086', 'https://arxiv.org/abs/1712.03198')
    r.reference(5, 'Efron, B. (1979). Bootstrap Methods: Another Look at the Jackknife. Annals of Statistics, 7(1), 1-26. doi:10.1214/aos/1176344552', 'https://doi.org/10.1214/aos/1176344552')
    r.reference(6, 'Holm, S. (1979). A Simple Sequentially Rejective Multiple Test Procedure. Scandinavian Journal of Statistics, 6(2), 65-70.', 'https://www.jstor.org/stable/4615733')
    r.heading('本稿の数理式と文献の関係')
    r.p(r'切断正規平均の式は本稿内で導出し、実装とは異なる理想選抜を説明するために使う。順位に基づく企業選択と空席連鎖は本アプリ独自の規則であり、上記の原著が提案したアルゴリズムではない。文献は問題設定と統計手法の背景として参照した。')

    for letter, month in zip('ABC', [36, 120, 240]):
        for family, label in [('selection', '転職なし'), ('mobility', '転職あり')]:
            r.section(f'付表{letter}. {month}か月 / {label}')
            rows = []
            for rho in RHOS:
                for noise in [0, 15]:
                    for method in METHODS:
                        x = effect(family, rho, method, month=month, noise=noise)
                        rows.append([f'{rho:g}', str(noise), LABELS[method], f'{x["mean"] / 1000:+.2f}', interval(x), f'{x.mcse / 1000:.2f}', pval(x.p_holm)])
            r.table(['ρ', '誤差', '制度', '平均差', '95% t区間', 'MCSE', 'Holm p'], rows, widths=[.45, .55, 1.18, .85, 1.92, .75, .95])
            r.p(r'各行n=64。同じ環境・時点の現職重視との差。平均差・区間・MCSEの単位は千成果単位、誤差は現職評価の標準偏差。Holm pは全108比較で補正している。区間は点ごとの区間であり、同時95%区間ではない。', small=True)
    (OUT / 'equations.json').write_text(json.dumps(r.equations, ensure_ascii=False, indent=2) + '\n')
    print(r.save())


if __name__ == '__main__':
    main()
