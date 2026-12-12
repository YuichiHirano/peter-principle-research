# 実験データと再現手順

**[Peter Lab 研究レポートを読む](../output/README.md)**

研究の結論と考察は上記の1ファイルにまとめています。以下の各フォルダにはデータの定義、実験条件、再現方法を収録しています。

| 実験 | 規模 | 集計データ |
| --- | ---: | --- |
| [専門職と不完全な適性検査](peter-specialist-2026-12/README.md) | 2,240市場 | [7条件の集計](peter-specialist-2026-12/summary.csv)・[対応差](peter-specialist-2026-12/effects.csv) |
| [人数制約と降格](peter-mobility-2026-12/README.md) | 主480市場・補足96市場 | [18条件の集計](peter-mobility-2026-12/summary.csv)・[対応差](peter-mobility-2026-12/effects.csv) |
| [企業の総合力](peter-strength-2026-12/README.md) | 1,600市場 | [主実験](peter-strength-2026-12/summary.json)・[追加実験](peter-strength-2026-12/sensitivity.json) |
| [社内選抜と転職判断](peter-channels-2026-12/README.md) | 5,632市場 | [要因別の推定値](peter-channels-2026-12/summary.json) |
| [応募戦略](peter-arena-2026-12/README.md) | 96市場 | [市場別の記録](peter-arena-2026-12/search.json) |
| [四半期採用と定年](peter-quarterly-2026-10/README.md) | 4,608市場 | [制度差と区間](peter-quarterly-2026-10/effects.csv) |
| [採用と昇進の分離](peter-retention-2026-10/README.md) | 3,968市場 | [制度差と区間](peter-retention-2026-10/effects.csv) |
| [単一企業の配置と過小評価](peter-staged-2026-09/README.md) | 3,840企業試行 | [主比較46件](peter-staged-2026-09/primary-contrasts.csv) |
| [月次の5社市場](peter-promotion-market-2026-09/README.md) | 3,072市場 | [累積成果の比較108件](peter-promotion-market-2026-09/output-contrasts.csv) |
| [給与・成長を含む初期モデル](peter-lab-2026-09/README.md) | 研修を除く26,112企業試行 | [純成果の比較306件](peter-lab-2026-09/report-net-contrasts.csv) |

同じ初期条件や過去の対照データを複数の実験で使うため、行数や試行数の合計は独立標本数を表しません。

## 結果を追加するとき

[研究レポート](../output/README.md)の該当する節に、問い、比較条件、指標の単位、結果、解釈の限界を追記します。実験フォルダには計画・データ・検算方法を置き、この表からリンクします。個別のレポートや印刷用ファイルを追加する必要はありません。

## 過去の版を再現するとき

[コマンドと対象コミット](../scripts/research/README.md)を確認してください。旧版の本文やPDFを参照する検証処理は、当時のチェックアウトで実行します。統合前の[実験別の本文](https://github.com/YuichiHirano/peter-principle-research/tree/c7e462a2b26bd64571d6549c49627c5f4c991f1958748209c6518378d25bd492/research)と[印刷版](https://github.com/YuichiHirano/peter-principle-research/tree/c7e462a2b26bd64571d6549c49627c5f4c991f1958748209c6518378d25bd492/output/pdf)はGit履歴に残しています。

[モデルの仮定と数式](../docs/model.md) · [トップに戻る](../README.md)
