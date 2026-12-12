# 採用と昇進の分離の実験データ

[研究レポート「旧モデルとの比較」](../../output/README.md#旧モデルとの比較) · [データ一覧](../README.md)

- [事前に固定した検証計画](protocol.md) / [条件・ソースの記録](manifest.json)
- [全5社の生データ](trajectories.jsonl.gz) / [自社試行データ](own-runs.csv.gz) / [条件平均](cell-means.csv) / [比較と区間](effects.csv)
- [全試行の整合確認](analysis-verification.json) / [独立な統計・理論・PDF検証](verification.json)

## 実験条件

アプリの固定能力・昇進・採用待ち時間のエンジンを利用する研究用の拡張。既存アプリのUIや過去の実験は変更していない。

- 以前は転職者の採用点も昇進基準と連動していた。今回は現職能力での採用を主条件とし、昇進と採用を分離した。
- 企業ごとに独立した初期人材を用意。競合は現職能力への重み1、0.75、0.25、0。抽選会社は使用しない。
- 主解析では両能力の測定誤差を0に統一。以前の現職誤差0・適性誤差10という非対称性を取り除いた。
- 転職先は自分の昇進点が同職種内で最も高順位になる企業。順位は昇進確率の代理であり、空席率や待ち時間を使った真の確率ではない。本人は真の能力と各社の基準を知る。
- 現職の「評価」は昇進点への反映を意味する。昇進と独立した承認の効用や専門職昇格は未導入。給与・成長・研修は含めない。

全62条件、64シード、3,968市場、476,160市場月、2,380,800企業月。全社の12か月ごとの記録は198,400行。単位はモデル内の尺度であり、現実の効果量へ校正していない。

## 再現

初期条件・計画・計算ソースをコミット `f78b2bb` で固定してから実行した。各ソースのSHA-256とデータハッシュを検証する。研究コードのソースを変えた実験は新しいstudy IDで行う。Pythonの解析・レポートは計算後の作成であり、解析コードのハッシュは別途保存する。

[月次モデルの実行手順](../../scripts/research/README.md)に従い、コミット `9394628` の別チェックアウトで uv を使う。

```bash
node --import ./scripts/research/register.mjs --test scripts/research/retention/verify.test.ts
node --import ./scripts/research/register.mjs scripts/research/retention/run.ts
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/retention/analyze.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/retention/report.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/retention/verify.py
```

生データ同梱のため、再解析だけなら `run.ts` は不要。PDF用の日本語TrueTypeフォントは `PETER_REPORT_FONT` で指定可能。既定はmacOSのArial Unicode。Nodeは22.12以上を推奨し、今回の実行環境は `runtime.json` に記録した。

## 検証記録

- 研究用Nodeテスト5件、既存アプリテスト51件に合格。アプリのproduction buildに合格。
- 全市場月の現職能力の会計恒等式、市場内の転入・転出の相殺、人物重複の不在を検証した。保存データの能力収支残差は最大約1.46×10⁻¹¹。
- 主要94比較の平均差、t区間、p値を独立に再計算し、Holm補正も別の逐次計算と照合した。
- 正規分布における選択的流出の条件付き平均の式を、相関3水準×必要差3水準の数値積分と照合した。
- PDF全12ページをPNGに描画して確認。結果の図表と数式付録を拡大確認し、欠落・重なり・はみ出しがないことを確認した。

今回のCLIはNodeの型除去実行を使い、アプリのtsconfigの対象外である。原実験ソースの再現を優先して固定している。
