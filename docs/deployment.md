# GitHub Pages と PR の承認

[公開中のシミュレーター](https://yuichihirano.github.io/peter-principle-research/) は、[GitHub Actions](../.github/workflows/pages.yml) が `main` のビルド結果から更新します。

## PR をマージする手順

1. PR の **Files changed** で最新の差分を確認します。**CI** は Node.js 24 で依存関係の復元、lint、アプリと四半期モデルのテスト、型検査、本番ビルドを実行します。[ローカルでの検証手順](development.md)も同じです。
2. CI の成功後、PR の **Human review** から Actions の実行画面を開きます。承認者は **Review deployments** で `pr-review` を選び、**Approve and deploy** を押します。ここで実行するのは確認したコミットの記録だけです。PR のコードのチェックアウトや Pages の公開は行いません。
3. **Human review** が成功したら、ドラフトの場合は **Ready for review** にしてからマージします。コミットを追加すると CI と承認が再度必要になります。

PR 自体の Approve は作成者本人には使えないため、リポジトリ所有者が自分の PR も確認できるように Actions の環境承認を使います。承認前に PR の最新コミットと Actions の対象コミットが一致していることを確認してください。

## 公開と再実行

`main` へのマージ後に CI を再実行し、成功した実行の `dist/` だけを `github-pages` 環境から公開します。公開権限は `deploy` ジョブだけに付与しています。Vite の `base: './'` と URL のハッシュを使うため、リポジトリのサブパスでも共有 URL を直接開けます。

公開をやり直す場合は [Actions](https://github.com/YuichiHirano/peter-principle-research/actions/workflows/pages.yml) で **Run workflow** を開き、`main` を選びます。公開後は、四半期の進行、実験ノートで作成した共有 URL の再読み込み、数理ラボの一括実験を確認します。

## リポジトリ設定

これらの設定はリポジトリを複製しても引き継がれません。

- **Settings → Pages** で公開元を **GitHub Actions** にします。環境 `github-pages` の公開元ブランチは `main` に限定します。公開元が未設定だと `configure-pages` が `Not Found` で失敗します。
- **Settings → Environments** で `pr-review` に所有者を Required reviewers として登録します。Prevent self-review はオフにし、管理者による承認のスキップは無効にします。この環境にシークレットは不要です。
- **Settings → Rules → Rulesets** で `main` への変更に PR を必須とし、GitHub Actions の `CI` と `Human review` の成功、`pr-review` 環境へのデプロイ成功を要求します。PR の通常の承認数は 0 にし、ルールを迂回できる対象は指定しません。
