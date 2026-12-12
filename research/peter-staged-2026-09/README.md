# 単一企業の配置と過小評価の実験データ

[研究レポート「旧モデルとの比較」](../../output/README.md#旧モデルとの比較) · [データ一覧](../README.md)

- [実行前の計画](protocol.md) / [全条件・ソースハッシュ](manifest.json) / [完了記録](completion.json)
- [主比較46件](primary-contrasts.csv) / [検証記録](verification.json)

「最適配置」は職務能力合計の厳密な最大化であり、チームの相乗効果を含む成果や全期間の経営の最適解ではない。最適配置では降格・配置換えを許すが、実際のシミュレーションは昇進経路を維持する。社員集合・充足役職数を同じにし、空席を勝手に埋めない。

## 計算モデルと標本数

研究版 `staged-1.0`。アプリ2.0.0の能力生成・自然退職・昇進・補充をそのまま共用し、CLIに過小評価による社外退出を追加した。アプリ画面の5社市場とは転職規則が異なる。能力固定、給与・成長・研修なし。

重複条件を共有した60セル×64シード=3,840企業試行、各240か月。0/36/120/240か月の15,360スナップショット。同じ64シードを全条件で共用し、3,840試行を独立な標本数とは数えない。全15,360配置を線形割当で最適化した。

主時点120か月、主指標は期末の現職能力合計。段階1の10比較、段階2の12比較、段階3の24比較の全46件を1つのHolm検定族にする。点ごとのt区間・MCSEと10,000回のペアbootstrap区間を収録。その他の指標・時点は記述的・探索的。最適配置不足率は各シードの比率を平均し、条件間の成果変化率は平均差÷基準平均を使う。

## データと再現

- `snapshots.jsonl.gz`：原始データ。環境×シード×時点の1行。`people`の各行は `[実務能力, 管理能力, 経営能力, 現職番号]`、職番号は0/1/2。各社員は実際に在籍する1人を表す。複数メンバーgzip。
- `runs.csv`：スナップショットごとの能力合計、最適値、配置不足率、人数、転職件数、累積指標。`capacityPerPerson`は在籍者平均、`exitRate`は100在籍人月あたりの転職件数。
- `cells.csv`：各セル・時点の平均とMCSE・点ごとの95%区間。退出者0人の場合の退出者能力は欠測。
- `effects.csv`：全966組のペア差。主46比較だけにHolm補正・bootstrap区間がある。
- `analysis.json`：解析件数・解析コードSHA-256。`verification.json`：自動照合結果とPDFハッシュ。
- `equations.json`：全26数式のLaTeX・番号・説明。`figures/`：全5図のPNG/PDF。

原始データから再解析・再描画する場合は、[月次モデルの実行手順](../../scripts/research/README.md)に従い、コミット `9394628` の別チェックアウトで uv を使う。

```bash
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/staged/analyze.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/staged/report.py
uv run --no-project --python 3.13 --with-requirements scripts/research/requirements.txt scripts/research/staged/verify.py
```

全シミュレーションを再実行する場合：

```bash
npm ci
node --import ./scripts/research/register.mjs scripts/research/staged/run.ts --plan
node --import ./scripts/research/register.mjs scripts/research/staged/run.ts
```

計算ソース基点は `8ce9f33`、解析・PDF・生データは後続コミットで保存する。既存study IDの条件・TSソースを変更すると再実行を拒否する。計算キャッシュはGit対象外。日本語フォントは `PETER_REPORT_FONT` で指定可能（既定macOS Arial Unicode）。

## 検証

2026-09-26実施。

- Node 5テスト：順位の向き・同点処理、条件の重複除去、誤差0の転職0、既存単一企業エンジンとの一致、履歴の省メモリ化での一致。
- Python 4テスト：小規模全列挙30例との最適解一致、機会費用の反例、同一職務能力・空集合・単一職種の境界。
- 原始15,360行のハッシュ・充足・重複・人数の収支・能力合計を検査。相関1の不足率0、誤差0の転職0も全行で確認。
- 独立の役職別線形計画として、全60条件のシード0・120か月を解き直し、席別割当ソルバーと一致。
- 966ペア比較の平均・MCSE・t区間・p値と46件のHolm補正を別計算で照合。
- 全21ページをPNGに描画して目視確認。本文に表示数式・統計手法説明がなく、付録が9ページ目から始まることも自動確認。主要図・最適化・順位判定のページを拡大確認。
