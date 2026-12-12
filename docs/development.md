# 開発と検証

Peter Lab は React、TypeScript、Vite で構築しています。サーバーAPIやアカウントは不要です。

## 開発環境

[起動と検証](../README.md#起動と検証)に従って依存関係をインストールします。開発時の確認環境は macOS、Apple M4 Pro、Node.js 25.6.1 です。

## テストとビルド

```bash
npm run lint
npm test
npm run research:verify
npm run build
npm run preview
```

GitHub Actions でも Node.js 24 で同じ検証を実行します。`npm run lint` は Oxlint で `src/`、`scripts/`、`vite.config.ts` を検査し、警告があれば失敗します。研究の再現に使うコードを保つため、[設定](../.oxlintrc.json)で市場モデル2ファイルの配列コピーと、研究テストで比較対象から外す分割代入の変数を例外にしています。

ビルドの出力先は `dist/`、プレビューは http://127.0.0.1:4173/ です。外部フォント・計測サービス・画像CDNへの接続はありません。スマートフォン幅390pxで操作できます。

一括実験の処理時間を計測するには、`npm run build` の後に `node scripts/benchmark.mjs` を実行します。

## 設計と検証記録

- [プロダクトバックログ](product-backlog.md) · [実装計画](implementation-plan.md)
- [初版の検証・性能・画面](verification-v1.md) · [経営ゲーム拡張の仕様と検証](game-enhancement.md)
- [モデル2.0の検証](verification-model-v2.md) · [モデル3.0の機能・ブラウザ検証](verification-v3.md)
- [GitHub Pages への公開手順](deployment.md)

[トップに戻る](../README.md)
