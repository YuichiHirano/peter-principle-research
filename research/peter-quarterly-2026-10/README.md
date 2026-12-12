# 四半期採用と定年の実験データ

[研究レポート「旧モデルとの比較」](../../output/README.md#旧モデルとの比較) · [データ一覧](../README.md)

2026-10-06。アプリモデル3.0.0、研究モデルquarterly-1.0。1ターン3か月の実行器で新規72条件×64シード=4,608市場を20年まで計算した。旧月次1,728市場の結果を対照として再利用した。

- [集計前に固定した計画](protocol.md) / [全条件・コードと旧データのハッシュ](manifest.json)
- [生データ・全5社69,120行](trajectories.jsonl.gz) / [完了記録](completion.json)
- [自社の全試行・旧月次対照を含む](own-runs.csv.gz) / [条件別平均](cell-means.csv) / [対応差・区間・MCSE・p値](effects.csv)
- [集計検証](analysis-verification.json) / [統計・PDF検証](verification.json)

## アプリと研究の条件差

研究は競合の現職重み1・0.75・0.25・0、会社間で独立に生成した初期人材。アプリ標準は現職重視・適性重視・50%混合・抽選で、初期能力と年齢を複製する。研究の転職検討率14.2625%は旧月次5%から換算した比較条件で、アプリ既定15%と区別する。シミュレーションの四半期処理・定年・採用・転職の関数はアプリと共通で、研究実行器との一致をテストしている。

## 再実行

リポジトリルートで実行する。Node.js 22.12以降。検証環境はNode25.6.1、Python3.13.2、NumPy2.3.5、pandas2.2.3、SciPy1.18.1、Matplotlib3.11.2、ReportLab4.4.9。日本語TrueTypeフォントが必要（既定はmacOSのArial Unicode、`PETER_REPORT_FONT`で変更可能）。Python の依存関係は [uv.lock](../../uv.lock) に固定した。

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm run build
pnpm run research:verify
pnpm run research:plan
```

公開済みの結果を再現するには、[uv](../../docs/development.md#研究用の-python-環境) を使う。解析・検証は実験時のソースの SHA-256 を照合するため、公開時点のコミット `ff67f27` を一時ディレクトリに展開する。以下はリポジトリ直下から実行し、出力も一時ディレクトリに保存する。保存済みの結果を検証するだけなら、展開後に最後の行だけを実行する。

```bash
study=$(mktemp -d)
git archive ff67f27 | tar -x -C "$study"
uv run --locked "$study/scripts/research/quarterly/analyze.py"
uv run --locked "$study/scripts/research/quarterly/report.py"
uv run --locked "$study/scripts/research/quarterly/verify.py"
```

同梱データの再解析には `research:run` の再実行は不要。全計算は4ワーカーで約204秒。計画・ソース固定は `ba13e14`。ソース・デザインの変更は別study IDとし、既存結果を上書きしない。旧月次モデルの再実行はコミット `9394628` を別ディレクトリへチェックアウトする。旧研究のコードを現在の四半期エンジンと組み合わせない。

## データの読み方と検証

`trajectories.jsonl.gz` は1行=条件×シード×会社×時点。`turn=12,40,80` は3・10・20年。`monthlyMobility` は旧月次比較用の率、`mobility` は実際の四半期率。`meanCapacity` は期末の現職能力合計の期間平均、`meanHeadcount` は期末人数の期間平均。`retiredN`・`hiredN` は累計、`retired` は定年時の能力合計。`meanAge` は各時点の在籍者平均年齢。

`own-runs.csv.gz` は自社13,824行に旧月次3,456行を追加した17,280行。旧月次には年齢と定年・新卒分類がなく、未定義欄は空欄のまま保持する。`effects.csv` の `primary=True` の132行だけに `holmP` を計算。`kind=retirement,time-step` は制度差の差で、単純な制度間比較ではない。相関1の微小な丸め誤差は統計上ゼロとして扱う。

全期で人数・能力収支、人物重複の不在、同一人物の年齢・能力保存、定年後の残留不在を確認。保存した累計から能力収支も再検証（最大残差2.55e-11）。全主要比較をSciPyの独立した検定関数で再計算し、逐次処理でHolm値を照合した。PDFはPopplerで全10ページをPNG化し、全ページのレイアウトおよび数式ページを拡大して確認済み。図はPNGとSVGを同梱。
