# 研究レポートと実験CLI

現行モデルの実験は、[起動と検証](../../README.md#起動と検証)に従ってリポジトリ直下で `pnpm install --frozen-lockfile` を実行してから開始する。

現行モデル3.0の検証は [四半期・新卒採用・定年](../../research/peter-quarterly-2026-10/README.md)。4,608市場・20年間を追加計算し、旧月次1,728市場と比較した。実験コード・ソースハッシュ・生データ・図表・PDFを保存している。

```bash
pnpm run research:plan
pnpm run research:verify
pnpm run research:run
python scripts/research/quarterly/analyze.py
python scripts/research/quarterly/report.py
python scripts/research/quarterly/verify.py
```

Python依存は `requirements.txt`。同梱データの再解析にはシミュレーションの再実行は不要。モデル／計画変更後は別study IDが必要。

**以下の月次研究の再実行コマンドは、コミット `a4c6993` の別チェックアウトで実行すること。** 現行の四半期モデルでは時間単位・年齢・保存形式が異なるため互換性はない。旧資料と生データは上書きしていない。

## 旧月次モデルの人材流出検証

前回の追加検証は [現職能力の評価と人材流出](../../research/peter-retention-2026-10/README.md)。5社の昇進と採用の基準を分け、転職によって制度の優劣が逆転する条件を3,968市場で検証した。研究用の `retention/` を使い、既存アプリと以下の過去研究は変更しない。

```bash
node --import ./scripts/research/register.mjs --test scripts/research/retention/verify.test.ts
node --import ./scripts/research/register.mjs scripts/research/retention/run.ts
python scripts/research/retention/analyze.py
python scripts/research/retention/report.py
python scripts/research/retention/verify.py
```

## 段階別研究（以下は旧月次モデル）

[段階別研究](../../research/peter-staged-2026-09/README.md)は、単一企業で能力相関と最適配置の差を評価し、過小評価による即時転職、評価期間・順位差の条件へ進む。手法はPDFの付録に収録する。研究版staged-1.0は当時のアプリの能力・昇進・補充エンジンを利用し、研究CLIで社外への即時退出を追加している。アプリの5社市場とは異なる条件である。

```bash
node --import ./scripts/research/register.mjs scripts/research/staged/run.ts --plan
node --import ./scripts/research/register.mjs --test scripts/research/staged/verify.test.ts
python scripts/research/staged/test_assignment.py
node --import ./scripts/research/register.mjs scripts/research/staged/run.ts
python scripts/research/staged/analyze.py
python scripts/research/staged/report.py
python scripts/research/staged/verify.py
```

Python依存は `requirements.txt`。同梱生データからの再解析には再シミュレーション不要。段階別研究のPDFは `output/pdf/peter-lab-research-2026-09.pdf`。新しい条件は別study IDで実行する。

## 先行する5社市場の研究


以下はモデル2.0.0当時のコマンドである。原実験の再解析コードはGit `90019b6`（研修除外レポート）および `4d3a602764a213ae5e8edfcd4d734c9885bb4c27`（原実験）に保持されている。

```bash
node --import ./scripts/research/register.mjs scripts/research/run.ts --plan
node --import ./scripts/research/register.mjs scripts/research/verify.ts
node --import ./scripts/research/register.mjs scripts/research/run.ts
python scripts/research/analyze.py
python scripts/research/report_v2.py
python scripts/research/verify_report_v2.py
```

`research:plan` は計画の表示のみ。`research:run` は新規の `research/peter-promotion-market-2026-09` に書く。旧研究のファイルを上書きしない。ソース変更後は別のstudy IDを使う。

計画は能力相関3水準 × 現職評価誤差2水準 × 転職検討率2水準 × 自社制度4種類 × 64シード = 3,072市場試行。各市場に自社と4つの異なる戦略の企業がある。1試行は240か月、記録は36・120・240か月。独立な反復単位は市場のシードであり、市場内の5社を独立標本とは数えない。同じシードを制度・環境間で再利用する。

主指標は120か月の自社累積成果。各環境で現職能力重視との差をシード単位で取る。全108比較（12環境 × 3比較制度 × 3時点）の累積成果の検定にHolm補正を適用する。補助指標の区間・検定は探索的。試行数は結果を見る前に64に固定し、有意になるまで追加しない。

解析は平均差、Monte Carlo標準誤差、Student tの点ごとの95%区間、10,000回のペアbootstrap百分位区間、Holm補正p値を出力する。定義と限界は [モデル文書](../../docs/model.md) に記載。Python依存は `requirements.txt`。データ取得・解析から論文本文の解釈を分ける。

`report_v2.py` と `figures_v2.py` が旧月次モデルの本文・5図・26数式を生成し、`verify_report_v2.py` がソース・統計・PDFの整合を検証する。`render_report.py` は出力先・モデル表記を引数で切り替える共通描画器。5社市場のPDFは `output/pdf/peter-lab-research-2026-09-model-2-market.pdf`。日本語TrueTypeフォントを `PETER_REPORT_FONT` で指定できる（既定はmacOSのArial Unicode）。

`report.py`、`report_scope.py`、`verify_report.py`、`archive.py`、`verify_compatibility.ts` は旧研究専用。現行モデルの結果の生成には使わない。旧版の再現手順は旧研究のREADMEを参照する。旧PDFは `peter-lab-research-2026-09-model-1.pdf` に保存した。

全実験とPDF生成は2026-09-26に完了。[モデル2.0の成果物と検証記録](../../research/peter-promotion-market-2026-09/README.md)を参照。
