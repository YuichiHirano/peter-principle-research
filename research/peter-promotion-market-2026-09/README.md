# 固定能力・昇進目的の転職：モデル2.0研究レポート

最新の段階別研究は [こちら](../peter-staged-2026-09/README.md)。本ページは5社市場モデルの先行研究で、異なる転職規則と指標を使う。

2026-09-26。現行アプリ2.0.0と同じ計算エンジンで、能力固定・給与なし・順位を比較する企業間転職の条件を再計算した日本語技術研究レポート。

- [26ページのPDF](../../output/pdf/peter-lab-research-2026-09-model-2-market.pdf)
- [本文・図表・文献](report.md) / [画像とSVG数式を埋め込んだHTML](report.html)
- [全108比較の成果差・MCSE・区間・Holm補正p値](output-contrasts.csv)
- [実行前の計画とソースハッシュ](manifest.json) / [実行完了記録](completion.json) / [検証結果](verification.json)

PDFは5図・26表示数式・全108比較の付表を収録する。ピーターの法則の原典、切断正規分布・逆ミルズ比・平均への回帰、昇進見込み順位、共通乱数・Monte Carlo誤差・bootstrap・Holm補正を定義する。数式一覧は [equations.json](equations.json)。

## 実験と結果の読み方

相関3水準（0 / 0.5 / 1）、現職評価誤差2水準（SD 0 / 15）、転職検討率2水準（月率0 / 1）、自社4制度、64シード、240か月。3,072市場試行、15,360企業軌跡、9,216記録行、737,280市場月を約592秒・4計算workerで実行した。64シードを全セルで共用し、市場内の5社は相互依存する。15,360社を独立な標本とは数えない。

主指標は120か月の自社累積成果。各環境で現職重視に対するシード単位のペア差を取る。全108比較（12環境×3比較制度×3時点）に一括してHolm補正を適用する。成果は金額や利益ではない。

相関0・現職評価誤差0での適性重視の自社成果差は、転職なしで+7.74%、転職ありで-24.35%。後者でも市場合計は+1.16%であり、自社の結果と市場全体は一致しない。割合は平均差÷基準平均で、各試行の割合の平均ではない。市場合計などの補助指標は探索的。

社員の能力は固定だが、企業ごとの社員構成・配置は変化する。順位は昇進確率ではなく代理指標であり、完全情報・空席制約・最良企業での待機という仮定が結果に関わる。制度の普遍的最適性や実在企業での効果は主張しない。

## データ定義

`raw.jsonl.gz` は1行=環境×制度×シード×時点。複数メンバーgzip形式で、Python `gzip.open` は全件を読む。

| 列 | 定義 |
| --- | --- |
| environment / method / replicate / seed / month | 条件、制度、0始まりの反復番号、対応シード、36 / 120 / 240月 |
| output / grossOutput | 自社の累積成果（同値、費用の控除なし） |
| marketOutput | 自社を含む5社の累積成果合計 |
| incoming / voluntary / marketTransfers | 自社の転入・転出 / 市場全体の転入の累積延べ人数 |
| personMonths / highPersonMonths | 月初在籍数を合計した人月 / 高能力者の対応人月 |
| voluntaryRate / highRate | 転出件数÷人月×100 / 高能力者の同率（年率ではない） |
| managerAbility / contributorAbility / executiveAbility | 月末の各役職の在籍者の当該職務能力平均 |
| fit / mismatch / kpi | 月末の現職能力平均 / 現職能力40未満の割合（%） / 当月の観測評価平均 |
| headcount / vacancies | 月末在籍人数 / 各月末空席数の累積 |
| promotionCount / promotedSource / promotedTarget | 累積実務→管理昇進件数 / 該当者の実務能力平均 / 管理能力平均 |
| sourceAbilitySum / targetAbilitySum | 上記昇進者の能力合計（イベント加重集計に利用可） |

高能力者は生成時の実務能力約69.88以上という固定分類。昇進者0人の平均はnullで、0点とは異なる。

`effects.csv` は7指標の756ペア比較、`cell-means.csv` は各セル・時点・17指標の2,448平均。昇進0件などの欠測は除いてnを記録する。t区間は点ごとの95%区間で、Holmによって同時区間に変わるわけではない。bootstrapは64ペアを単位に10,000回の復元抽出、再標本化シード20260914。割合表示の区間は絶対差の区間を観測した基準平均で割る表示上の規格化で、比率パラメータの厳密な区間ではない。

## 再現

同梱データからの解析・PDF再生成には、シミュレーションの再実行は不要。

[月次モデルの実行手順](../../scripts/research/README.md)に従い、コミット `9394628` の別チェックアウトで uv を使う。

```bash
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/analyze.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/report_v2.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/verify_report_v2.py
```

計算ソースは `aa1701a6f08b54a5a7794029965b53891e8680dd`。manifestの全23ソースハッシュと、現行ファイル・Git保存ファイルの一致を検証している。分析コードのSHA-256は `analysis.json` に記録する。フォントは `PETER_REPORT_FONT` で日本語TrueTypeフォントを指定できる（既定macOS Arial Unicode）。

全実験の再実行は `npm ci`、`npm run research:verify`、`npm run research:run`。既存study IDはソースと条件が一致する場合だけ再利用できる。条件を変える場合は新しいstudy IDにする。

## 検証記録

2026-09-26に以下を確認。

- 9,216行の充足・重複なし・生データSHA-256一致。各セル64シード。
- 23個のTS/mjsソースと計算時Gitコミットの一致。
- 756ペア比較の平均・MCSE・t区間・p値を生データから独立に照合し、108個のHolm補正と2,448個のセル平均も一致。
- 転職なしの移動数0、累積成果の同値列、人数上限、人月率と昇進能力合計の整合。
- `npm run research:verify`：通常履歴・省メモリ集計・ブラウザ用集計について2系統4ケースで一致。
- PDF全26ページをPNGに描画して目視確認。数式・図表・付表の欠字、重なり、切れなし。数式・統計・市場成果・付表のページを拡大確認。

旧モデルの結果は [旧研究記録](../peter-lab-2026-09/README.md) と別PDFに保全し、本稿に転用していない。
