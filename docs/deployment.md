# GitHub Pages での公開

[公開中のシミュレーター](https://yuichihirano.github.io/peter-principle-research/) は、[GitHub Actions](../.github/workflows/pages.yml) が `main` のビルド結果から更新します。

## 検証と公開のタイミング

CI は `package.json` の `devEngines.packageManager` で指定した pnpm を使い、`pnpm install --frozen-lockfile` で依存関係を復元します。

- PR を作成・更新すると、CI が Node.js 24 で依存関係の復元、lint、アプリと四半期モデルのテスト、型検査、本番ビルドを実行します。PR では Pages の成果物をアップロードせず、公開サイトも更新しません。[ローカルでの検証手順](development.md)も参照してください。
- マージなどで `main` が更新されると、同じ検証を実行し、成功した場合にその実行で生成した `dist/` を公開します。Pages への書き込み権限は `deploy` ジョブだけに付与しています。

## 公開設定と再実行

リポジトリの **Settings → Pages** で公開元に **GitHub Actions** を選び、**Settings → Environments → github-pages** で公開元ブランチを `main` に限定します。`configure-pages` が `Not Found` で失敗した場合は、Pages の公開元を確認してください。

公開をやり直すには [Actions](https://github.com/YuichiHirano/peter-principle-research/actions/workflows/pages.yml) で **Run workflow** を開き、`main` を選びます。

Vite の `base: './'` と URL のハッシュを使うため、リポジトリのサブパスでも共有 URL を直接開けます。公開後は、四半期の進行、実験ノートで作成した共有 URL の再読み込み、数理ラボの一括実験を確認します。
