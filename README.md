# Peter Lab

ピーターの法則を手がかりに、組織設計を試すブラウザ上の実験室です。React + TypeScript + Viteで構築し、サーバーAPIなしで動きます。

## 現在できること

PBI-001「サンプル組織の社員と配置を見る」を実装しました。

- 経営職1人・管理職10人・実務担当100人の組織を表示
- 社員選択で名前・ID・役職・所属・役職別の潜在能力を表示
- 組織マップ／社員一覧の切替、名前・社員ID・役職での検索
- 同じシードで初期配置と能力を再現
- 潜在能力と観測評価の違いをモデル説明で確認

時間の進行と昇進は、次のPBI-002で追加します。現時点の画面は初期状態の観察用です。

## 起動

Node.js 22.12以降とnpmを使用します。今回の動作確認環境はmacOS・Node.js 25.6.1・npm 11.9.0です。

```bash
npm ci
npm run dev
```

表示されたローカルURL（既定は http://127.0.0.1:5173/ ）を開いてください。開発サーバーはローカルホストだけで待ち受けます。

```bash
npm test        # 初期生成・再現性・所属・相関・分類境界の検証
npm run build   # TypeScriptの型検証と静的ファイルの生成
npm run preview # dist/ のローカル確認
```

公開用のファイルは `dist/` に生成されます。GitHub Pagesの公開workflowはPBI-006で追加予定です。`base: './'` でリポジトリ配下の相対アセット参照に対応する構成にしています。

## 設計・検証記録

- [実装計画](docs/implementation-plan.md)
- [プロダクトバックログ](docs/product-backlog.md)
- [現行モデルの仕様](docs/model.md)
- [PBI-001の検証記録](docs/verification-pbi-001.md)

依存パッケージのバージョンは `package.json` と `package-lock.json` に固定しています。画像・Webフォント・計測サービスへの外部リクエストは使っていません。
