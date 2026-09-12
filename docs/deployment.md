# GitHub Pagesでの公開

PBI-006は公開準備済み。公開先リポジトリ、Git認証、Pages設定が未確定のため、実際のpushと公開URLでの確認は未実施。

`.github/workflows/pages.yml` はPR時にテストとビルドを実行し、mainへのpush時に検証済みの `dist/` をPagesへ公開する。Actionsの参照は公式の[現行Vite公開手順](https://vite.dev/guide/static-deploy.html#github-pages)に掲載されたcommit SHAを使用（2026-09-09確認）。Node.js 24を使用する。

1. 公開先リポジトリを `origin` に設定し、mainをpushする。
2. リポジトリのSettings → Pages → SourceをGitHub Actionsにする。
3. ActionsのValidate and deploy Peter Labを実行する。
4. deployジョブが返すURLを直接開き、再読み込み、時間進行、設定変更を確認する。

アセットは `base: './'` により相対参照する。単一ページで、URL共有は実装済みでhashに格納するため、リポジトリ配下でもサーバー側のルーティング設定を必要としない。API、認証サーバー、データベースは不要。

2026-09-12：Git remoteは未設定。全機能のローカル実装・静的buildは完成しています。公開先リポジトリURLが決まれば、そのリポジトリへmainをpushして公開workflowを実行できます。公開後は共有リンクの直接表示とWorker一括実験も確認してください。
