# Podcaster の本文内可視化

`visual`・`graphics`・`model`・`process` の選び方と書き方は [markdoc-visualization スキル](https://github.com/hskksk/agent-skills/tree/main/skills/markdoc-visualization) を参照する。入力を受理するかは [markdoc-react のパーサー](https://github.com/hskksk/markdoc-react/blob/main/docs/visualization-authoring.md) が判定する。記事の保存先と sidecar の運用は [knowledges](https://github.com/hskksk/knowledges/blob/main/KNOWLEDGE_LAYOUT.md) を参照する。

## 検証

Podcaster のチェックアウトでワークスペースのパッケージをビルドし、対象の原稿を指定する。

```sh
pnpm markdoc:build
pnpm markdoc:check-visuals /path/to/knowledges/content/article/index.mdoc
```

まとめて検証する場合は `CONTENT_ROOT=/path/to/knowledges pnpm markdoc:check-visuals --all` で `content/` と `garden/` を走査する。ローカルではファイルと行を表示する。CI では文書番号、行、タグ、診断コードを表示する。

警告だけの場合は終了コード 0、エラーがある場合は 1 を返す。警告を確認し、エラーを修正する。公開前には、対象のタグに対応するサイトのプレビューで表示を確認する。

## 編集・表示

Keystatic にはタグごとの編集用ラッパーがある。保存後に JSON fence がそのまま保持されることを確認できるまでは、Markdoc の原文を編集する。

`chart` と `graph` は [Podcaster の制限付きプロファイル](../../apps/web/lib/markdoc/chart-profile.ts)に従う。プロファイルの検証には `pnpm --filter @podcaster/web markdoc:check-chart-profile` を使う。

`textify` は検索や音声向けのテキスト抽出で、本文の図解 JSON を `alt` に置き換える。
