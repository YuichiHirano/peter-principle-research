# 開発と検証

Peter Lab は React、TypeScript、Vite で構築しています。サーバーAPIやアカウントは不要です。

## 開発環境

Node.js 22.12 以降と [pnpm](https://pnpm.io/ja/installation) を使用します。CI では Node.js 24 を使います。pnpm のバージョンは `package.json` の `devEngines.packageManager` で 12.29.0 に固定しています。

初回はリポジトリ直下で依存関係をインストールし、開発サーバーを起動します。以前の環境から移行する場合は、先に既存の `node_modules/` を退避してください。

```bash
pnpm install --frozen-lockfile
pnpm run dev
```

## テストとビルド

テストと本番ビルドの確認は別のターミナルで実行します。

```bash
pnpm run lint
pnpm test
pnpm run research:verify
pnpm run build
pnpm run preview
```

`pnpm run lint` は Oxlint で `src/`、`scripts/`、`vite.config.ts` を検査し、警告があれば失敗します。研究の再現に使うコードを保つため、[設定](../.oxlintrc.json)で市場モデル2ファイルの配列コピーと、研究テストで比較対象から外す分割代入の変数を例外にしています。

依存関係の更新時は `pnpm-lock.yaml` の差分も確認してください。`pnpm-workspace.yaml` で公開後24時間未満のバージョンを除外し、未審査の依存パッケージのビルドスクリプトがあればインストールを停止します。`fsevents` のビルドスクリプトは実行しません。

開発サーバーは http://127.0.0.1:5173/ 、本番ビルドのプレビューは http://127.0.0.1:4173/ で開けます。公開ファイルの出力先は `dist/` です。外部フォント・計測サービス・画像CDNへの接続はありません。スマートフォン幅390pxで操作できます。

一括実験の処理時間を計測するには、`pnpm run build` の後に `node scripts/benchmark.mjs` を実行します。

## Dependabot による脆弱性対応

[Dependabot の設定](../.github/dependabot.yml)を `main` にマージしたら、管理者が [Settings → Advanced Security](https://github.com/YuichiHirano/peter-principle-research/settings/security_analysis) で **Dependency graph** が有効であることを確認し、**Dependabot alerts** と **Dependabot security updates** を順に有効にします。[GitHub の設定手順](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-security-updates)も参照してください。

対象は pnpm の依存関係、研究用の `scripts/research/requirements.txt`、GitHub Actions です。通常のバージョン更新 PR は作成しません。修正版がある[アラート](https://github.com/YuichiHirano/peter-principle-research/security/dependabot)に対して、Dependabot が週次スケジュールを待たずに修正 PR の作成を試みます。パッチ・マイナー更新は対象ごとにまとめ、メジャー更新は個別に確認します。

PR では修正版の差分と CI の結果を確認します。研究用 Python パッケージは現在の CI の対象外なので、変更時には[実験の再現手順](../scripts/research/README.md)に沿って影響を確認してください。

## 設計と検証記録

- [プロダクトバックログ](product-backlog.md) · [実装計画](implementation-plan.md)
- [初版の検証・性能・画面](verification-v1.md) · [経営ゲーム拡張の仕様と検証](game-enhancement.md)
- [モデル2.0の検証](verification-model-v2.md) · [モデル3.0の機能・ブラウザ検証](verification-v3.md)
- [GitHub Pages への公開手順](deployment.md)

[トップに戻る](../README.md)
