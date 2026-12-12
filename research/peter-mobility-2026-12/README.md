# 人数制約と降格の実験データ

[研究レポート「人数制約と降格」](../../output/README.md#人数制約と降格) · [比較計画](protocol.md) · [実験データ一覧](../README.md)

## 再現

リポジトリ直下で Node.js 25.6.1、Python 3.13 を使用。集計にはPythonの標準ライブラリのみを使う。アプリの初期設定は変更しない。

```bash
node --import ./scripts/research/register.mjs --test scripts/research/mobility/verify.test.ts
python3 scripts/research/mobility/analyze.py --verify
```

全試行を再計算する場合は次を実行する。個票を上書きし、最後に既存CSVと照合する。CSVを新規作成する場合だけ `--verify` を外す。図5・6の再作成は[図の生成手順](../../scripts/research/README.md#統合レポートの図)を参照。

```bash
node --import ./scripts/research/register.mjs scripts/research/mobility/run.ts
node --import ./scripts/research/register.mjs scripts/research/mobility/reference.ts
python3 scripts/research/mobility/analyze.py --verify
```

## データ

- [主実験の個票](runs.jsonl.gz)は15条件 × 32シード。[補足比較](reference.jsonl.gz)は3条件 × 32シード。各行が1市場、企業順は PETER、MERIT、NOVA、BLEND、CHANCE。補足のうち従来条件32行は[既存の個票](../peter-strength-2026-12/runs.jsonl.gz)と累積生産量・適性不足の延べ在任期間・転入数を会社別に照合した再計算で、新規の独立反復には含めない。
- [条件別平均](summary.csv)・[各社の平均](companies.csv)・[シード単位の対応差と近似95%区間](effects.csv)。条件名の数字は1,000人からの上下幅。none は交代なし、external は外部交代（数字は閾値）、internal は内部のみ、both は両方、manager は外部から課長への交代のみ。legacy は旧来の翌期補充。主比較は `200-external10` と `200-none`。
- `base` は1社あたり初期四半期の生産量。`production` は累積生産量、`personQuarters` は各期首の全役職の在籍数の合計。`staff` は10年後の担当者数、`atLower / atUpper` は上下限に達した四半期数、`retired` は定年と自然退職の合計。旧モデルは上下限の回数と退職数を集計せず、この3欄を0で初期化している。比較には使用しない。
- `managerHires / directorHires` は外部から直接課長・部長になった累計。部長の外部交代1件で `directorDrops` と `managerDrops` がそれぞれ1件増える。降格数は延べ件数で同じ社員を複数回含みうる。`lowManagers / lowDirectors` は適性不足の課長・部長の期末人数の40期合計。
- `index` は5社または各社の10年累積生産量を、初期の生産量を40期維持した場合を100として表示。`perPerson` は累積生産量を人四半期で割る。`staffSD / indexSD` は市場ごとの5社の母標準偏差の平均。`policyGap` は通常配置のNOVAとMERITの指数差。図2の制度交換を含む推定量とは異なる。

## 処理の詳細

[実験モデル](../../scripts/research/mobility/model.ts)は[大企業の初期化・昇進得点](../../src/features/arena/enterprise.ts)と[社員の希望先計算](../../src/features/arena/game.ts)を共用する。課長の応募先も同職のまま比較し、先方の部長に就ける場合だけ転職する。降格による転職リスクの予見や新しい肩書自体の効用は扱わない。

毎期、期首の人員で生産し、定年・自然退職者を選抜対象から外す。部長、課長、担当者の席順に、空いた席ごとに必要な社内昇進と新卒補充を行う。元の担当者席の所属課を引き継ぐ。企業間移動による担当者の増員先は、その時点で最も人数の少ない課（同数なら課番号順）。人数制約は会社単位で、課ごとの下限・上限や管理負荷による倍率変更は設定していない。

応募者の希望順は転職開始時に固定し、全社で現職能力の降順に処理する。先の転出が空けた受入枠は次巡に利用でき、下限からの転出は転入で人数が回復するまで待つ。上位職の転出や交代後は現在の在籍者を見て対象を更新する。降格者と今期の昇進・採用者は再交代しない。社内交代がある場合は、外部移動の終了後、部長、課長の順に比較する。

市場の生産指数は全社の初期生産量を分母とする。前節の111人モデルの自社基準とは異なる。補足の旧モデルは通常の同職転職を先に完了し、その期に転入した担当者を現職能力順に課長と比較する。したがって補足の2条件間では補充時期に加え、応募順や配置規則も異なる。
