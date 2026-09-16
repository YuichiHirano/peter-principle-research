# Peter Lab シミュレーション研究（2026-09）

日本語の技術研究レポート。モデル1.0.0、ソース基点 `35b34bb`。
45環境・162制度条件セル、共通256シード（追加系統は先頭128）、28,416会社試行、各240か月。
同じシードを条件間で繰り返し使うため、28,416は独立標本数ではない。

## 読む順序

1. [本文・図表・参考文献](report.md)。[画像を埋め込んだHTML版](report.html)もオフラインで読める。
2. [23ページのPDF](../../output/pdf/peter-lab-research-2026-09.pdf)。本文はMarkdown版と共通。
3. [実験計画・推定対象・多重比較の規約](protocol.md)。
4. [理論的導出と近似の成立条件](theory.md)。
5. [全351比較の純成果差・区間・勝率・Holm補正p値](net-contrasts.csv)。

2026-09-17の本文改訂で、数式を番号付きの表示数式に組み直し、次の説明を追加した。

- 第0節：PeterとHullの1969年の原典、原理の意味と本研究による定式化の区別、エージェントベースモデル。
- 第2・3節：潜在能力と表示尺度、切断正規分布と逆ミルズ比の導出、観測誤差、能力成長、時間費用。
- 第5節：共通乱数、Monte Carlo誤差・MCSE、信頼区間、ペア・ブートストラップ、FWER・Holm補正の計算例、Bonferroni同時区間、Wilson区間、経験分布。

PDFの表示数式は埋込数式フォントによるベクトル描画、文中数式は高解像度画像である。
HTMLはSVG数式を埋め込んでいるため、CDNや外部フォント、JavaScriptなしで読める。狭い画面では長い表示数式を横スクロールできる。
Markdownには同じLaTeX数式、`equations.json`には全表示数式の番号・LaTeX・説明を保存した。数式の表示に対応していないMarkdownビューアではPDFかHTMLを使う。
実験設定・生データ・解析結果は変更していない。

## 生データとメタデータ

- `manifest.json`：本実行前に保存した全条件・ソースSHA-256・乱数規則・解析計画。
- `raw.jsonl.gz`：1行=環境×制度×シード×時点。gzipは複数メンバー形式。Python `gzip.open` 等で全件を読める。
- `completion.json`：実行件数、経過時間、生データのSHA-256。
- `cells.csv`：各条件の平均、SD、MCSE、点ごとの95%区間、分位点。
- `effects.csv`：実績選抜に対するペア差。補助指標は探索的。
- `pooled-rates.csv`：人月分母を合算した加重転職率。本文の会社単位平均率とは別。
- `analysis.json`：充足検査・解析件数・解析依存パッケージの版。
- `figures/`：PNGとSVGの図1-8。
- `replay/`：アプリに読み込める4条件のJSON。各条件で120か月のペア差が平均に最も近いシードを選んだ。選択規則と期待値は `replay-examples.json` に記録。
- `verification.md`：計算・解析・PDF・再現例の検証記録。

### 列の定義

`environment` はmanifestの条件ID、`method` は制度ID、`replicate` は0始まりの組番号、`seed` は実際のアプリ用シード。`month` は36/120/240。
`net/gross/cost` は累積純成果/実成果/費用。`netOutput/grossOutput/totalCost` はアプリのFinancials名による同値列。
`payroll` は手当を含む全給与で、`bonusPay/specialistPay` はその内数。`hiringCost/assessmentCost/trainingCost` は給与とは別の費用。
`satisfaction` は月末在籍者平均、`departedSatisfaction` は自然退職を含む退職時平均。
`voluntaryRate/highRate` は退職人数÷対応する在籍人月×100（年率ではない）。高能力分類は入社時実務能力の理論上位20%、成長後の再分類はしない。
`managerAbility/contributorAbility/executiveAbility` は各月末役職集団の当該役職能力平均。`fit` は全社平均。`mismatch` は表示能力40未満の比率（%）。`kpi` は当月に観測した評価の在籍役職横断平均。
`promotedSource/promotedTarget` はその会社の累積実務→管理昇進者の、昇進時実務/管理能力平均。社員が昇進後に成長した能力とは違う。`sourceAbilitySum/targetAbilitySum/promotionCount` からイベント加重集計も再現できる。
`vacancies` は月末空席数の累積（期末空席数ではない）。`specialists` は期末の実務専門職人数。
補助率の欠測はJSONのnull/CSVの空欄で保持し、ゼロと区別する。

## 再現方法

リポジトリのルートで実行する。Node v25.6.1で検証。アプリ側コードは複製せず、TypeScriptの計算関数を直接読み込む。

```bash
npm ci
npm run research:verify
npm run research:plan
npm run research:run
python3 -m venv .venv-research
source .venv-research/bin/activate
python -m pip install -r scripts/research/requirements.txt
python scripts/research/analyze.py
python scripts/research/report.py
python scripts/research/verify_report.py
```

`run` は最大4個の計算Workerを使う。完了した16シード単位の圧縮ファイルを `.cache/` に保持し、同じ条件とソースなら中断後に再開できる。解析は `.cache` に依存せず同梱の `raw.jsonl.gz` から再実行できる。
既存研究とソース/設計ハッシュが異なると上書きを拒否する。研究を変更する場合は `design.ts` のSTUDY_IDと解析の出力先を新しいIDにする。READMEなどの文書修正では計算結果は変わらない。

日本語図表はmacOSのヒラギノ、PDFはArial Unicodeを既定で使う。他OSでは `PETER_REPORT_FONT` に日本語を含むTrueTypeフォントを指定できる。図表も同変数に対応する。
数式にはMatplotlib同梱のSTIXフォントを使用する。LaTeX本体のインストールは不要。本文と理論補足は`report.py`・`explanations.py`を共通の原稿として生成し、数式画像の作業用キャッシュは`tmp/pdfs/math/`へ保存する。
シミュレーションのコードと保存形式は変更していない。PDF・図表は既存のブラウザアプリの公開物に自動では含めない。

この研究は未校正のモデル内での比較である。企業データに対する推定、実証的な制度効果の検証、先行論文の厳密再現には該当しない。
