# 専門職と不完全な適性検査のデータ

[統合レポートの結果と考察](../../output/README.md#専門職と不完全な適性検査) · [計画と初回集計後の修正](protocol.md) · [実装](../../scripts/research/specialist/)

## 再現と検算

リポジトリ直下で依存関係を導入後、次の順で実行する。保存済みの個票からCSVを検算するだけなら2行目のみでよい。3〜4行目は個票とCSVを更新する。

```bash
node --import ./scripts/research/register.mjs --test scripts/research/specialist/verify.test.ts
python3 scripts/research/specialist/analyze.py --verify
node --import ./scripts/research/register.mjs scripts/research/specialist/run.ts
python3 scripts/research/specialist/analyze.py
```

## 観測単位

- [runs.jsonl.gz](runs.jsonl.gz) は1行が1市場。7条件 × 32シード × 10配置。seed は企業・個人の乱数に使う番号。rotation は0〜4がABCDE、5〜9がDECABをそれぞれ0〜4社分左にずらした配置。各行に初期の1社の四半期生産量 base、検査相関 r、専門職待遇の効用 benefit、検討率 mobility、会社順の firms を収録。初期の同じ席は5社で能力と年齢を共有し、検査誤差・退職・検討の乱数は個人ID別。転職してもIDは同じ。
- [paired.csv](paired.csv) は条件・制度・シードごとに10配置を平均。[summary.csv](summary.csv) はその32シード平均。first は配置平均の総合力が単独首位だったシード数。同率首位は含めない。
- [effects.csv](effects.csv) は10組の制度差。contrast の左から右を引いたシード別の差について平均 mean、標準誤差 se、平均±1.96標準誤差 low・high、差が正・負のシード数 wins・losses を記録する。絶対値が1e−9以下は引き分け。区間は多重比較未補正。
- scenario は standard（0.7、10点、5%）、low・high（相関のみ0.3・0.9）、bonus0・bonus5・bonus20（効用のみ0・5・20点）、closed（検討率のみ0%）。policy はA・Dが現職、B・Eが検査、Cが折半。D・Eに専門職あり。

## 指標の定義

各市場・各社で先に比率を計算してから平均する。各期は四半期。10年間の移動・昇進は延べ件数。

| 集計列 | 各社での計算 |
| --- | --- |
| production / index | 40期の生産量合計 / その合計を初期生産量の40倍で割り100倍した指数 |
| staff | 最終期末の担当者数。専門職を含む |
| payroll / specialist | 期首給与の40期合計 / 期首専門職数の40期平均 |
| perPerson / perPay | 生産量合計を期首の全社員の延べ人数 personQuarters / 給与総額 payroll でそれぞれ割った値 |
| skilledIn / skilledOut / skilledNet | 実務能力80点以上の担当者の転入 / 転出 / 転入−転出。専門職制度の有無にかかわらず同じ判定 |
| skilledExitPct | 転出件数を各期の転職検討抽選に参加できる実務能力80点以上の担当者延べ人数 eligibleQuarters で割り100倍。定年・退職・昇進・当期新卒を除く |
| managerLowPct / directorLowPct | 各期末に現職能力が四捨五入後40点未満の課長・部長の延べ人数をそれぞれ4,000・400で割った百分率。初期の在任者を含む |
| managerPromotions / directorPromotions | 課長・部長への昇進件数 |
| managerFit / directorFit | 各役職への新任者の真の職務能力点の平均。初期の在任者を除く |

個票には転入・転出、退職、人数下限・上限に達した期数、降格、外部管理職採用、役職別の適性不足人期、昇進者数・適性点合計、専門職の延べ人数も保存した。計算中に毎期の人数・役職・社員ID・純移動の保存を検査する。再集計時は給与、降格ゼロ、転職なしと待遇効用ゼロの対照、条件と配置の網羅性を検査する。
