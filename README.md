# Peter Lab

**Peter Lab は、ピーターの法則をシミュレーションで検証するための研究用リポジトリです。**

昇進の判断で、今の仕事の成果と次の役職への適性のどちらを重視するか。標準の「企業の総合力」では、5社がそれぞれ異なる昇進戦略を10年間続けた場合の成果を比較します。初期設定では企業間の転職はありません。昇進基準を途中で変える「昇進会議」と、社員の動きを追う「転職市場を追う」はオプションから開けます。

- [研究レポートと実験データ](research/README.md)
- [シミュレーターを開く](https://yuichihirano.github.io/peter-principle-research/) · [使い方](docs/experiments.md)
- [モデルの仮定と数式](docs/model.md)

## 起動と検証

Node.js 22.12 以降と [pnpm](https://pnpm.io/ja/installation) 12.29.0 を使用します。

```bash
pnpm install --frozen-lockfile
pnpm run dev
```

起動後に [シミュレーター](http://127.0.0.1:5173/) を開きます。計算と保存はブラウザ内で完結します。

[実験の再現手順](scripts/research/README.md) · [テストとビルド](docs/development.md)
