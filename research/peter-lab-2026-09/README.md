# Peter Lab シミュレーション研究（2026-09）

**旧モデルの実験記録です。** 2026-09-26からの現行アプリ2.0.0は能力成長・給与を廃止し、企業間転職を別の仕組みに変更しました。本稿の数値・結論を現行モデルへ流用できません。保存・再現例は旧版で開いてください。新モデルの結果は [モデル2.0の研究レポート](../peter-promotion-market-2026-09/README.md) を参照。

日本語の技術研究レポート。現行本文は、モデル1.0.0の原実験から研修を使う比較を除いた42環境・144制度条件セル、26,112会社試行を対象とする。各240か月、共通256シード（追加系統は先頭128）。同じシードを条件間で繰り返し使うため、26,112は独立標本数ではない。

原実験45環境・162制度セル・28,416会社試行の設定、生データ、全解析CSVは変更していない。全計算ソースをGit `4d3a602764a213ae5e8edfcd4d734c9885bb4c27` に保存している（実行時のソース基点は `35b34bb`）。当時のアプリは研修を削除したモデル1.1.0（Git `90019b6`）。

## 読む順序

1. [本文・図表・参考文献](report.md)。[画像を埋め込んだHTML版](report.html)もオフラインで読める。
2. [22ページのPDF](../../output/pdf/peter-lab-research-2026-09-model-1.pdf)。本文はMarkdown版と共通。
3. [原実験の計画・推定対象・多重比較の規約](protocol.md)。
4. [理論的導出と近似の成立条件](theory.md)。
5. [本稿の306比較の純成果差・区間・勝率・Holm補正p値](report-net-contrasts.csv)。補正は[原実験の351比較](net-contrasts.csv)に対する値を維持する。

2026-09-17の数式改訂で、数式を番号付きの表示数式に組み直し、次の説明を追加した。

- 第0節：PeterとHullの1969年の原典、原理の意味と本研究による定式化の区別、エージェントベースモデル。
- 第2・3節：潜在能力と表示尺度、切断正規分布と逆ミルズ比の導出、観測誤差、能力成長、時間費用。
- 第5節：共通乱数、Monte Carlo誤差・MCSE、信頼区間、ペア・ブートストラップ、FWER・Holm補正の計算例、Bonferroni同時区間、Wilson区間、経験分布。

PDFの表示数式は埋込数式フォントによるベクトル描画、文中数式は高解像度画像である。
HTMLはSVG数式を埋め込んでいるため、CDNや外部フォント、JavaScriptなしで読める。狭い画面では長い表示数式を横スクロールできる。
Markdownには同じLaTeX数式、`equations.json`には全表示数式の番号・LaTeX・説明を保存した。数式の表示に対応していないMarkdownビューアではPDFかHTMLを使う。
2026-09-22の改訂で、研修系統と研修を含む他社戦略GROVEを本文の比較対象から除外した。仕事経験による成長と、評価による自主学習は対象に残した。原実験の多重比較補正を引き継ぎ、対象変更後に補正を弱めていない。本文は7図・32表示数式を収録する。

## 生データとメタデータ

- `manifest.json`：本実行前に保存した全条件・ソースSHA-256・乱数規則・解析計画。
- `raw.jsonl.gz`：1行=環境×制度×シード×時点。gzipは複数メンバー形式。Python `gzip.open` 等で全件を読める。
- `completion.json`：実行件数、経過時間、生データのSHA-256。
- `cells.csv`：各条件の平均、SD、MCSE、点ごとの95%区間、分位点。
- `effects.csv`：実績選抜に対するペア差。補助指標は探索的。
- `pooled-rates.csv`：人月分母を合算した加重転職率。本文の会社単位平均率とは別。
- `analysis.json`：充足検査・解析件数・解析依存パッケージの版。
- `report-scope.json`：対象選択の規則、全144セルのID、件数、推定精度の集計。除外は施策の内容で決め、結果の符号では選ばない。
- `report-net-contrasts.csv`：現行本文の306比較。元の補正p値・区間をそのまま抽出。
- `compatibility.json`：旧モデル1.1.0と原実験の照合記録。144セルのシード0について3時点の全指標432行が厳密一致。4つの再現例も確認。
- `figures/`：掲載7図のPNGとSVG。旧04-training・07-bundlesは原実験の記録として保持し、現行の4戦略比較は09-bundles-no-trainingを使う。
- `replay/`：旧版アプリに読み込める4条件のJSON。各条件で120か月のペア差が平均に最も近いシードを選んだ。選択規則と期待値は `replay-examples.json` に記録。
- `verification.md`：計算・解析・PDF・再現例の検証記録。

### 列の定義

`environment` はmanifestの条件ID、`method` は制度ID、`replicate` は0始まりの組番号、`seed` は実際のアプリ用シード。`month` は36/120/240。
`net/gross/cost` は累積純成果/実成果/費用。`netOutput/grossOutput/totalCost` はアプリのFinancials名による同値列。
`payroll` は手当を含む全給与で、`bonusPay/specialistPay` はその内数。`hiringCost/assessmentCost` は給与とは別の費用。原実験の `trainingCost` 列は履歴用に保持しているが、現行本文の対象条件では0である。
`satisfaction` は月末在籍者平均、`departedSatisfaction` は自然退職を含む退職時平均。
`voluntaryRate/highRate` は退職人数÷対応する在籍人月×100（年率ではない）。高能力分類は入社時実務能力の理論上位20%、成長後の再分類はしない。
`managerAbility/contributorAbility/executiveAbility` は各月末役職集団の当該役職能力平均。`fit` は全社平均。`mismatch` は表示能力40未満の比率（%）。`kpi` は当月に観測した評価の在籍役職横断平均。
`promotedSource/promotedTarget` はその会社の累積実務→管理昇進者の、昇進時実務/管理能力平均。社員が昇進後に成長した能力とは違う。`sourceAbilitySum/targetAbilitySum/promotionCount` からイベント加重集計も再現できる。
`vacancies` は月末空席数の累積（期末空席数ではない）。`specialists` は期末の実務専門職人数。
補助率の欠測はJSONのnull/CSVの空欄で保持し、ゼロと区別する。

## 再現方法

モデル1.1.0時点のコードを別ディレクトリに取り出してから実行する。現行モデル2.0のCLIでは旧モデルとの一致を検証できない。原実験の生データは同梱済みで、本文の再生成に全シミュレーションの再実行は不要。

```bash
git worktree add --detach ../peter-lab-report-v1 95c73ad
cd ../peter-lab-report-v1
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/report.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/verify_report.py
npm ci
npm test
npm run research:verify
node --import ./scripts/research/register.mjs scripts/research/verify_compatibility.ts
```

`report.py` は元のCSVから対象を抽出し、本文・理論補足・対象比較CSV・4戦略の図・PDF・HTMLを再生成する。`verify_report.py` は原実験の生データSHA-256と保存コミットの全ソースハッシュを照合し、対象集合・件数・元の補正値との一致、数式・埋込画像・PDFを検査する。Git履歴が浅い場合は保存コミットが必要になる。

原実験全体を再実行するときは、元のコードを別ディレクトリで使う（既存の作業フォルダを書き換えない）。

```bash
git worktree add --detach ../peter-lab-study-v1 3c82e98
cd ../peter-lab-study-v1
npm ci
npm run research:verify
npm run research:run
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/analyze.py
```

保存コミットの `analyze.py` は原実験全351比較を解析する。本稿の本文は、上記 `peter-lab-report-v1` に戻って `report.py` を実行する。

モデル2.0のCLIは、固定能力・昇進目的の企業間転職を扱う新規実験 `peter-promotion-market-2026-09` に対応する。旧研究と出力先・指標・集計単位が異なる。詳細は [現行CLIの計画](../../scripts/research/README.md) を参照。本稿の306比較と新モデルの結果を混同しない。

`run` は最大4個の計算Workerを使う。完了した16シード単位の圧縮ファイルを `.cache/` に保持し、同じ条件とソースなら中断後に再開できる。既存研究とソース/設計ハッシュが異なると上書きを拒否する。研究を変更する場合は `design.ts` のSTUDY_IDと解析の出力先を新しいIDにする。

日本語図表はmacOSのヒラギノ、PDFはArial Unicodeを既定で使う。他OSでは `PETER_REPORT_FONT` に日本語を含むTrueTypeフォントを指定できる。図表も同変数に対応する。
数式にはMatplotlib同梱のSTIXフォントを使用する。LaTeX本体のインストールは不要。本文と理論補足は`report.py`・`explanations.py`を共通の原稿として生成し、数式画像の作業用キャッシュは`tmp/pdfs/math/`へ保存する。
旧版の再現例JSONは、研修を使わないためモデル1.1.0のアプリにも読み込める。研修を使った旧版の保存はモデル1.0.0で開く。PDF・図表は既存のブラウザアプリの公開物に自動では含めない。

この研究は未校正のモデル内での比較である。企業データに対する推定、実証的な制度効果の検証、先行論文の厳密再現には該当しない。
