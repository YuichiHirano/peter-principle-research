# GitHub Pages と PR の承認

[公開中のシミュレーター](https://yuichihirano.github.io/peter-principle-research/) は、[GitHub Actions](../.github/workflows/pages.yml) が `main` のビルド結果から更新します。

## PR をマージする手順

1. 作成者はドラフトの準備ができたら **Ready for review** を押します。**CI** は Node.js 24 で依存関係の復元、lint、アプリと四半期モデルのテスト、型検査、本番ビルドを実行します。[ローカルでの検証手順](development.md)も同じです。
2. 作成者以外の書き込み権限を持つレビュアーが PR の **Files changed** で差分を確認し、**Review changes → Approve → Submit review** で承認します。レビュー後に差分が変わった場合は再承認が必要です。
3. **CI** の成功と承認1件がそろったらマージできます。PR からは Pages の成果物のアップロードや公開を行いません。

GitHub では作成者が自分の PR を承認することはできません。所有者本人が承認する場合は、別の作成者が PR を開く必要があります。

## 公開と再実行

`main` へのマージ後に CI を再実行し、成功した実行の `dist/` だけを `github-pages` 環境から公開します。公開権限は `deploy` ジョブだけに付与しています。Vite の `base: './'` と URL のハッシュを使うため、リポジトリのサブパスでも共有 URL を直接開けます。

公開をやり直す場合は [Actions](https://github.com/YuichiHirano/peter-principle-research/actions/workflows/pages.yml) で **Run workflow** を開き、`main` を選びます。公開後は、四半期の進行、実験ノートで作成した共有 URL の再読み込み、数理ラボの一括実験を確認します。

## リポジトリ設定

これらの設定はリポジトリを複製しても引き継がれません。

- **Settings → Pages** で公開元を **GitHub Actions** にします。環境 `github-pages` の公開元ブランチは `main` に限定します。公開元が未設定だと `configure-pages` が `Not Found` で失敗します。
- **Settings → Rules → Rulesets** で対象を `main` にし、**Require a pull request before merging** を有効にします。承認数を1件にし、変更の追加時は以前の承認を取り消します。ルールを迂回できる対象は指定しません。
- **Require status checks to pass** で GitHub Actions の `CI` を必須にします。
