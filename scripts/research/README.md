# 実験の再現と検算

[研究レポート](../../output/README.md) · [データ一覧](../../research/README.md)

新しい実験結果は `output/README.md` に追記する。以下で個別の本文やPDFを生成・検査するコマンドは、旧版を当時のコードで再現するためのもの。

現行モデルの実験は、[起動と検証](../../README.md#起動と検証)に従ってリポジトリ直下で `pnpm install --frozen-lockfile` を実行してから開始する。

## 統合レポートの図

リポジトリ直下で `uv run --locked scripts/research/report_figures.py` を実行すると、保存された個票・履歴・集計から [研究レポート](../../output/README.md)の図1〜7と補足の散布図を `output/figures/` に再生成する。市場の再計算は不要。図1は通常配置の履歴、図2・3は制度を交換した配置も含む推定値、図4と散布図は順位方式・相関0.5・検討率2%の64組を使う。図5・6には[人数制約と降格の実験](../../research/peter-mobility-2026-12/README.md)の集計を使う。図7は[専門職と不完全な適性検査の制度差](../../research/peter-specialist-2026-12/effects.csv)から描く。

[Python 環境](../../docs/development.md#研究用の-python-環境)と日本語フォントを使用する。ヒラギノ角ゴシック、Noto Sans CJK JP、Noto Sans JP、游ゴシックを自動検出する。別のフォントを使う場合は環境変数 `PETER_REPORT_FONT` にフォントファイルのパスを指定する。

## 専門職と不完全な適性検査

[2,240市場の実験と再現手順](../../research/peter-specialist-2026-12/README.md)。保存済みの市場別個票と集計CSVの整合性は `python3 scripts/research/specialist/analyze.py --verify` で検算する。

## 企業の総合力と上位職の適性

[1,600市場の実験・データ](../../research/peter-strength-2026-12/README.md)。`pnpm run research:strength:verify` は市場別データから画面用集計を検算する。`pnpm run research:strength` は8ワーカーで大企業5社の全市場を再計算し、個票と集計を更新した後、うち128市場を再生して図表用の履歴を保存する。

## 固定方針の5社での転職先探索

`pnpm run research:arena` で16シード × 3種類の選好 × 2種類の応募範囲の10年間を再計算し、[研究フォルダ](../../research/peter-arena-2026-12/README.md)の `search.json` を更新する。初期四半期は各応募者の単独の戦略変更も検算する。

## 昇進会議と転職判断の分解

[計画・検証・データ](../../research/peter-channels-2026-12/README.md)。`pnpm run research:channels:verify` で5,632市場の個票とアプリ表示用データを検算する。`pnpm run research:channels` は4ワーカーで市場からすべて再計算し、同じ研究フォルダの集計・図用データ・個票を更新する。条件を変更する場合は別の研究フォルダを用意する。

## 四半期制と年齢

Python の処理には [uv](../../docs/development.md#研究用の-python-環境) を使う。リポジトリ直下で `uv run --locked scripts/research/staged/test_assignment.py` を実行すると、固定した環境で配置計算を検証できる。

現行モデル3.0の検証は [四半期・新卒採用・定年](../../research/peter-quarterly-2026-10/README.md)。4,608市場・20年間を追加計算し、旧月次1,728市場と比較した。実験コード・ソースハッシュ・生データ・図表を保存している。

```bash
pnpm run research:plan
pnpm run research:verify
```

[四半期研究の再解析・レポート生成・検証](../../research/peter-quarterly-2026-10/README.md#再実行)は、保存されたソースハッシュと一致する公開時点のコードで行う。再解析にはシミュレーションの再実行は不要。`pnpm run research:run` でモデルや計画を変更して実験する場合は別の study ID が必要。

**以下の月次研究の再実行コマンドは、コミット `9394628` の別チェックアウトで実行すること。** 現行の四半期モデルでは時間単位・年齢・保存形式が異なるため互換性はない。旧コミットには `uv.lock` がないため、当時の `scripts/research/requirements.txt` を `uv run` に渡す。段階別研究と5社市場の検証には、各 `manifest.json` の `sourceCommit` を含む元の Git 履歴も必要になる。

## 旧月次モデルの人材流出検証

月次の追加検証は [現職能力の評価と人材流出](../../research/peter-retention-2026-10/README.md)。5社の昇進と採用の基準を分け、転職によって制度の優劣が逆転する条件を3,968市場で検証した。研究用の `retention/` を使い、既存アプリと以下の過去研究は変更しない。

```bash
node --import ./scripts/research/register.mjs --test scripts/research/retention/verify.test.ts
node --import ./scripts/research/register.mjs scripts/research/retention/run.ts
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/retention/analyze.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/retention/report.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/retention/verify.py
```

## 段階別研究（以下は旧月次モデル）

[段階別研究](../../research/peter-staged-2026-09/README.md)は、単一企業で能力相関と最適配置の差を評価し、過小評価による即時転職、評価期間・順位差の条件へ進む。手法はPDFの付録に収録する。研究版staged-1.0は当時のアプリの能力・昇進・補充エンジンを利用し、研究CLIで社外への即時退出を追加している。アプリの5社市場とは異なる条件である。

```bash
node --import ./scripts/research/register.mjs scripts/research/staged/run.ts --plan
node --import ./scripts/research/register.mjs --test scripts/research/staged/verify.test.ts
node --import ./scripts/research/register.mjs scripts/research/staged/run.ts
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/staged/analyze.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/staged/report.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/staged/verify.py
```

同梱生データからの再解析には再シミュレーション不要。新しい条件は別study IDで実行する。

## 先行する5社市場の研究


以下はモデル2.0.0当時のコマンドである。原実験の再解析コードはGit `95c73ad`（研修除外レポート）および `3c82e98`（原実験）に保持されている。

```bash
node --import ./scripts/research/register.mjs scripts/research/run.ts --plan
node --import ./scripts/research/register.mjs scripts/research/verify.ts
node --import ./scripts/research/register.mjs scripts/research/run.ts
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/analyze.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/report_v2.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/verify_report_v2.py
```

`research:plan` は計画の表示のみ。`research:run` は新規の `research/peter-promotion-market-2026-09` に書く。旧研究のファイルを上書きしない。ソース変更後は別のstudy IDを使う。

計画は能力相関3水準 × 現職評価誤差2水準 × 転職検討率2水準 × 自社制度4種類 × 64シード = 3,072市場試行。各市場に自社と4つの異なる戦略の企業がある。1試行は240か月、記録は36・120・240か月。独立な反復単位は市場のシードであり、市場内の5社を独立標本とは数えない。同じシードを制度・環境間で再利用する。

主指標は120か月の自社累積成果。各環境で現職能力重視との差をシード単位で取る。全108比較（12環境 × 3比較制度 × 3時点）の累積成果の検定にHolm補正を適用する。補助指標の区間・検定は探索的。試行数は結果を見る前に64に固定し、有意になるまで追加しない。

解析は平均差、Monte Carlo標準誤差、Student tの点ごとの95%区間、10,000回のペアbootstrap百分位区間、Holm補正p値を出力する。定義と限界は [モデル文書](../../docs/model.md) に記載。データ取得・解析から論文本文の解釈を分ける。

`report_v2.py` と `figures_v2.py` が旧月次モデルの本文・5図・26数式を生成し、`verify_report_v2.py` がソース・統計・PDFの整合を検証する。`render_report.py` は出力先・モデル表記を引数で切り替える共通描画器。日本語TrueTypeフォントを `PETER_REPORT_FONT` で指定できる（既定はmacOSのArial Unicode）。

`report.py`、`report_scope.py`、`verify_report.py`、`archive.py`、`verify_compatibility.ts` は旧研究専用。現行モデルの結果の生成には使わない。旧版の再現手順は旧研究のREADMEを参照する。

全実験とPDF生成は2026-09-26に完了。[モデル2.0の成果物と検証記録](../../research/peter-promotion-market-2026-09/README.md)を参照。
