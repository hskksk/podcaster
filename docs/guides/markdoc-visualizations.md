# 本文内可視化の作者・編集者向けガイド

仕様の正本は [markdoc-react](https://github.com/hskksk/markdoc-react/blob/main/docs/visualization-authoring.md) と、[統合設計](../architecture/markdoc-declarative-visualization.md)。`visual`・`graphics`・`model`・`process` は単独の Markdoc ブロックに JSON fence を一つ入れる。版、alt、数値の出典や仮定を明示する。図なしでも論旨が読めるようにする。任意コード・外部リソースは使わない。

担当者、工程、判断、データ操作を表すときは `process version="1"` を使う。書き方は [受注業務の合成サンプル](https://github.com/hskksk/markdoc-react/blob/v0.9.0/docs/design/business-process/examples/order-process.v1.json) を参照する。

## 検証

```sh
pnpm markdoc:build
pnpm markdoc:check-visuals path/to/index.mdoc
pnpm markdoc:check-visuals --all
pnpm --filter @podcaster/web markdoc:check-chart-profile
```

デフォルトではcheckout済みのcontent/gardenを走査。CIではprivate内容やパスをログに出さず、ローカルではファイルと行を表示。公開fixtureでテストする。Keystaticにはwrapperを用意するが、保存→再読込でJSON fenceをlosslessに保持できることを確認するまではraw Markdoc編集を推奨する。未知versionの書き換えや破棄は禁止。

部分的な工程図の警告は内容を確認する。検証エラーがあるとコマンドは失敗する。

chart/graphはサイトの限定profileでのみ描画される。EChartsはbar/line/pie、Vega-Liteはinline data.valuesと基本mark/encoding、Cytoscapeはdata要素と固定の安全なlayout。その他のspecはfallback。必要な表現はprofileの明示的な拡張かvisual/graphicsを利用する。

textifyは本文内の図解JSONをaltへ置換する。原文は変更しない。検索・音声・treemapの実際の経路で不要なpayloadが混入していないかも確認する。
