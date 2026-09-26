# 固定能力・昇進目的の転職の実験

現行のCLIはモデル2.0.0を使う。原実験の再解析コードはGit `90019b6`（研修除外レポート）および `4d3a602764a213ae5e8edfcd4d734c9885bb4c27`（原実験）に保持されている。

```bash
npm run research:plan
npm run research:verify
npm run research:run
python scripts/research/analyze.py
python scripts/research/report_v2.py
python scripts/research/verify_report_v2.py
```

`research:plan` は計画の表示のみ。`research:run` は新規の `research/peter-promotion-market-2026-09` に書く。旧研究のファイルを上書きしない。ソース変更後は別のstudy IDを使う。

計画は能力相関3水準 × 現職評価誤差2水準 × 転職検討率2水準 × 自社制度4種類 × 64シード = 3,072市場試行。各市場に自社と4つの異なる戦略の企業がある。1試行は240か月、記録は36・120・240か月。独立な反復単位は市場のシードであり、市場内の5社を独立標本とは数えない。同じシードを制度・環境間で再利用する。

主指標は120か月の自社累積成果。各環境で現職能力重視との差をシード単位で取る。全108比較（12環境 × 3比較制度 × 3時点）の累積成果の検定にHolm補正を適用する。補助指標の区間・検定は探索的。試行数は結果を見る前に64に固定し、有意になるまで追加しない。

解析は平均差、Monte Carlo標準誤差、Student tの点ごとの95%区間、10,000回のペアbootstrap百分位区間、Holm補正p値を出力する。定義と限界は [モデル文書](../../docs/model.md) に記載。Python依存は `requirements.txt`。データ取得・解析から論文本文の解釈を分ける。

`report_v2.py` と `figures_v2.py` が現行モデルの本文・5図・26数式を生成し、`verify_report_v2.py` がソース・統計・PDFの整合を検証する。`render_report.py` は出力先・モデル表記を引数で切り替える共通描画器。PDFは `output/pdf/peter-lab-research-2026-09.pdf`。日本語TrueTypeフォントを `PETER_REPORT_FONT` で指定できる（既定はmacOSのArial Unicode）。

`report.py`、`report_scope.py`、`verify_report.py`、`archive.py`、`verify_compatibility.ts` は旧研究専用。現行モデルの結果の生成には使わない。旧版の再現手順は旧研究のREADMEを参照する。旧PDFは `peter-lab-research-2026-09-model-1.pdf` に保存した。

全実験とPDF生成は2026-09-26に完了。[モデル2.0の成果物と検証記録](../../research/peter-promotion-market-2026-09/README.md)を参照。
