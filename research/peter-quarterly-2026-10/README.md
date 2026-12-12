# 四半期制・新卒採用・定年と人材流出

2026-10-06。アプリモデル3.0.0、研究モデルquarterly-1.0。1ターン3か月の実行器で新規72条件×64シード=4,608市場を20年まで計算した。旧月次1,728市場の結果を対照として再利用した。

- [PDF（10ページ）](../../output/pdf/peter-lab-quarterly-2026-10.pdf)
- [自己完結HTML（数式描画済み）](report.html) / [Markdown](report.md)
- [集計前に固定した計画](protocol.md) / [全条件・コードと旧データのハッシュ](manifest.json)
- [生データ・全5社69,120行](trajectories.jsonl.gz) / [完了記録](completion.json)
- [自社の全試行・旧月次対照を含む](own-runs.csv.gz) / [条件別平均](cell-means.csv) / [対応差・区間・MCSE・p値](effects.csv)
- [集計検証](analysis-verification.json) / [統計・PDF検証](verification.json)

## 結果

相関0.5・65歳定年・四半期採用で、10年間の**適性重視 − 現職重視**の差は次の通り。評価誤差0、企業間採用は現職能力で選抜し、昇進基準と分離している。

| 四半期の転職検討率 | 自社累積成果差 | 点ごと95%区間 | 期間平均能力差 |
| --- | --- | --- | --- |
| 0% | +4.74% | +4.06〜+5.42% | +2.51% |
| 14.2625% | -16.54% | -17.39〜-15.68% | -16.59% |
| 48.8% | -21.15% | -22.06〜-20.25% | -20.73% |

- 四半期・定年を加えても、転職が可能な場合に制度の優劣が逆転する。
- 中間検討率では、旧月次の-13.25%から、四半期・定年なしで-16.37%へ変化。検討確率の換算だけでは、人事の頻度や採用待ち時間は等しくならない。
- 定年追加による制度差の変化は、転職なしでは適性重視の優位を広げた。転職ありの相関0.5では識別できなかった（差の差のHolm補正p=1）。同等性を証明したわけではない。
- 相関0.5・検討率14.2625%・現職重視で、年1回採用の成果は四半期採用より2.72%低い。平均在籍人数109.02→106.34人。採用周期間の絶対値比較は探索的。
- 相関1では制度間差が消えることを確認した。

百分率区間は対応差の区間を基準の標本平均で尺度換算したもので、分母の不確実性を含む比率の厳密な区間ではない。主要132比較を1族としてHolm補正した。3・20年、年齢、役職別能力、人数、市場全体は探索的。

22歳入社・65歳定年・初期一様年齢は仮定。年齢で能力は変化せず、新卒も同じ母集団から採る。結果は実企業の効果量の推定ではない。手法・Peterの原著命題・順位百分位・共通乱数・Monte Carlo誤差・Holm補正の定義はPDF付録に収録。

## アプリと研究の条件差

研究は競合の現職重み1・0.75・0.25・0、会社間で独立に生成した初期人材。アプリ標準は現職重視・適性重視・50%混合・抽選で、初期能力と年齢を複製する。研究の転職検討率14.2625%は旧月次5%から換算した比較条件で、アプリ既定15%と区別する。シミュレーションの四半期処理・定年・採用・転職の関数はアプリと共通で、研究実行器との一致をテストしている。

## 再実行

リポジトリルートで実行する。Node.js 22.12以降。検証環境はNode25.6.1、Python3.13.2、NumPy2.3.5、pandas2.2.3、SciPy1.18.1、Matplotlib3.11.2、ReportLab4.4.9。日本語TrueTypeフォントが必要（既定はmacOSのArial Unicode、`PETER_REPORT_FONT`で変更可能）。依存の詳細は `scripts/research/requirements.txt`。

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm run build
pnpm run research:verify
pnpm run research:plan
pnpm run research:run
python3 -m venv .venv-research
.venv-research/bin/pip install -r scripts/research/requirements.txt
.venv-research/bin/python scripts/research/quarterly/analyze.py
.venv-research/bin/python scripts/research/quarterly/report.py
.venv-research/bin/python scripts/research/quarterly/verify.py
```

同梱データの再解析には `research:run` の再実行は不要。全計算は4ワーカーで約204秒。計画・ソース固定は `ba13e14`。ソース・デザインの変更は別study IDとし、既存結果を上書きしない。旧月次モデルの再実行はコミット `a4c6993` を別ディレクトリへチェックアウトする。旧研究のコードを現在の四半期エンジンと組み合わせない。

## データの読み方と検証

`trajectories.jsonl.gz` は1行=条件×シード×会社×時点。`turn=12,40,80` は3・10・20年。`monthlyMobility` は旧月次比較用の率、`mobility` は実際の四半期率。`meanCapacity` は期末の現職能力合計の期間平均、`meanHeadcount` は期末人数の期間平均。`retiredN`・`hiredN` は累計、`retired` は定年時の能力合計。`meanAge` は各時点の在籍者平均年齢。

`own-runs.csv.gz` は自社13,824行に旧月次3,456行を追加した17,280行。旧月次には年齢と定年・新卒分類がなく、未定義欄は空欄のまま保持する。`effects.csv` の `primary=True` の132行だけに `holmP` を計算。`kind=retirement,time-step` は制度差の差で、単純な制度間比較ではない。相関1の微小な丸め誤差は統計上ゼロとして扱う。

全期で人数・能力収支、人物重複の不在、同一人物の年齢・能力保存、定年後の残留不在を確認。保存した累計から能力収支も再検証（最大残差2.55e-11）。全主要比較をSciPyの独立した検定関数で再計算し、逐次処理でHolm値を照合した。PDFはPopplerで全10ページをPNG化し、全ページのレイアウトおよび数式ページを拡大して確認済み。図はPNGとSVGを同梱。
