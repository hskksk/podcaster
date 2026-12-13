# Markdoc本文内の宣言的可視化・数理モデルの統合設計

Status: Proposed（未実装）

## 1. 目的

knowledges の Markdoc に、文章の途中で概念・因果・比較を理解する図解、自由な合成図、条件を変えて操作できる数理モデルを保存できるようにする。gardenだけでなく公開記事にも適用できる共通基盤とする。既存のtreemap（記事全体の地図）、section-visuals（節の要旨）、本文（論理・詳細）に、新しい本文内可視化を追加する。

共通ライブラリの公開仕様と実装計画は [markdoc-react の設計PR #32](https://github.com/hskksk/markdoc-react/pull/32) を正本とする。本書はサイトへの統合、依存同期、コンテンツ運用、検証、ロールアウトの責務を定める。共通schemaや式文法をここで複製しない。

## 2. 現状

- knowledges は別repo。pnpm knowledge:checkout が取得し、Vercel prebuildで参照する。garden は private surface の SSG。
- apps/web/app/garden/[slug]/page.tsx → PrivateNoteArticle → prepareMarkdoc(renderSource) → MarkdocArticleBody → MarkdocContent の経路。prepareMarkdoc はserverでparse/transformし、Tagインスタンスをplain objectへシリアライズする。
- apps/web/markdoc/config.ts は @hskksk/markdoc-react/server の createMarkdocConfig とアプリ固有extensionsを使用。MarkdocContent は手動でコンポーネントmapを組み、MarkdocProvider に highlighter / diagramRenderer / theme を渡す。
- workspace の packages/markdoc-react (0.7.0) に Article Visual Engine v1、9種のspec、server-safe ./section-visual export、CSS、テストがある。独立 repo の main にはこの実装がまだ存在しない。
- workspace の Chart/Graph と adapter API は存在するが、MarkdocContent のコンポーネントmapとproviderにchart/graphは未登録。apps/web/package.jsonにも対応ライブラリは未追加。
- section-visuals.yml は見出しIDと本文SHAに結び付くsidecar。prepareMarkdoc の sectionVisualIds と injectSectionVisualSlots、SectionVisualSlot が既存の挿入経路。gardenの現経路はsidecar IDを渡していない。本文タグを使うためにgardenでsidecar機能を必須化する必要はない。

参照: [既存section visual設計](article-section-visuals.md)、[server transform設計](markdoc-react-server.md)、[公開/非公開surface設計](public-private-sites.md)。

## 3. 責務分割・依存の収束

| 責務 | 正本 |
| --- | --- |
| visual / graphics / model のschema・version・parser・描画・数式評価・CSS | hskksk/markdoc-react |
| npm / server-safe exports、standalone demo、共通fixtures | hskksk/markdoc-react |
| SSG、Markdocタグ登録、provider、adapter注入、サイトテーマ | podcaster |
| sidecarの読込・SHA・見出しID・sticky rail | podcaster |
| Keystatic編集UI、CI、プレビュー、段階的導入 | podcaster |
| 記事、gardenのノート、作者用Agent Skill | knowledges |

独立版を共通コードの正本にする。最初に workspace 内の section-visual/、parse-v1、flowLayers、ArticleVisualView、SectionVisual、CSS、server-safe export、テストを上流へ移管する。上流にしかないuserscript、demo、既存adapter APIを保持し、無関係な差分は別PRで扱う。

移管・切替は次の順序とする。

1. podcaster の現在のworkspaceと独立版の差分をファイル/公開API/依存/ビルド設定単位に棚卸しし、必要な追加機能と未移管のtreemap等を明示する。
2. 上流で v1互換を検証し、visualタグと必要exportsをリリースする。
3. podcaster は当面同期済みworkspaceを使うか、同等のnpm版へpinする。選択は未移管機能の監査結果に基づく。両方を並行編集しない。npm移行ならpnpm-lock、prebuild、workspace参照、CSS export、テストコマンドを同時に確認する。
4. sidecar・treemap・既存Markdownの非回帰と本番同等SSGを確認してから旧workspaceの整理を別PRで行う。

v1の互換APIがないnpm版へ先に切り替えない。設計PRのマージ自体は機能のリリースではない。上流の実装とリリースが先行し、サイト導入が後続する。公開repoにprivate gardenの本文、URL一覧、frontmatter、秘密情報をコピーしない。共通fixtureは公開可能な合成データで作る。

## 4. 利用体験と表示責務

~~~mermaid
flowchart TD
    A["index.mdoc"] --> B["prepareMarkdoc (RSC/SSG)"]
    S["section-visuals.yml (任意)"] --> C["既存sidecar loader"]
    C --> B
    B --> D["plain render tree"]
    D --> E["MarkdocContent + MarkdocProvider"]
    E --> F["visual: 意味構造"]
    E --> G["graphics: 合成図"]
    E --> H["model: 操作可能な数式"]
    E --> I["diagram/chart/graph: 既存adapter"]
    E --> J["SectionVisualSlot: 既存節要旨"]
~~~

本文タグは指定位置に出す。section-visuals の自動挿入・sticky rail と混同しない。両方が存在する場合、作者は同じ図を重複させない。既存のsidecarは変更不要で、見出しID/SHAの現行契約を守る。sidecar v1 は既存仕様のまま。v2をsidecarに解禁する必要がある場合は別途validatorとenvelope policyの変更を行う。本文内タグの追加だけでsidecarの仕様を広げない。

| コンテンツ | 役割 |
| --- | --- |
| Markdown本文・表 | 正確な論旨・値・出典 |
| treemap | 文書全体の構造と読書位置 |
| section-visuals.yml | 見出し単位の要旨・関係 |
| visual | 本文内の意味構造（既存9種 + v2追加6種） |
| graphics | 図形・自動配置・接続の合成 |
| model | パラメータ操作・数式・出力 |

タグはページ全体の理解に必要な場所だけに置く。本文の読みやすさを優先し、モバイルでは原則全幅、長い図は拡大またはスクロール、テキスト代替を用意する。modelはSSRで既定値を表示し、JSロード後に操作できる。印刷/検索でもタイトル・説明・既定値や表の読解が可能であることを目指す。

## 5. Markdocサイト統合

### 5.1 サーバー側

apps/web/markdoc/config.ts は upstream createMarkdocConfig を引き続き利用し、アプリ内に新しいschemaを複製しない。upstreamの /server で新規タグを解釈し、解析結果をserializable propsへ変換する。prepareMarkdoc のserializeRenderableはJSON互換を検査し、undefinedや特殊型を入れない。新タグの不正payloadはCIではエラー、読書画面ではそのブロックだけalt fallbackにする。既存本文のvalidate方針を不用意に変更しない。ビルド時にstrict検査を選択するhost APIを必要に応じ上流と調整する。

apps/web/scripts/markdoc-site-config-check.ts と fixtures/markdoc-site-config.sha256 を更新するのは、schema差分をレビューし意図した変更のみであると確認した後。juken用config/transformの非回帰を確認する。新規のAPI routeやDB/migrationは不要。public/private surfaceの境界、static export、noindexを変更しない。

### 5.2 クライアント側

apps/web/components/MarkdocContent.tsx のcomponent mapを upstream builtinComponents + siteComponents（サイト版Heading/Callout/PodcastPlayer/SectionVisualSlotが優先）へ整理する案を採用する。既存コンポーネントの挙動をスナップショット等で確認する。上流の Visual / Graphics / Model、Chart / Graphを登録し、同じ名前でサーバーのrender treeから解決できるようにする。SectionVisualSlotは既存の登録を維持。

Chart/Graphはパッケージだけで描画できるわけではない。apps/webの依存に ECharts、Vega/Vega-Lite/vega-embed、Cytoscape を追加し、上流の createChartRenderer / createGraphRenderer と各handlerをproviderへ注入する。対応versionとライセンスは実装時に確認する。Mermaid/D2と同様、必要なエンジンを動的importする（初期段階はtag存在を見てlazy load、必要ならadapter単位）。不使用ページに重量級依存を読み込まない。unmount時のdispose、theme変更、resize、import失敗のsource/alt fallbackを確認する。

新規engineは外部データ取得不要。既存の汎用chart/graphのspecはJSONでも外部URL、loader、HTML等を使える場合がある。特にAI生成コンテンツを表示する場合は、Vegaのdata/urlや外部image、EChartsの外部画像/HTML tooltip等を検査し、CSPとadapterの安全な設定を確認する。任意のnetwork accessを許さないprofileをsiteで定め、判定できない入力はsource fallbackとする。既存adapterの全機能を無条件に有効化しない。

### 5.3 CSS・アクセシビリティ

上流のstyles.css（Article Visual CSSも含む）を一箇所で読み、サイトのテーマ変数に接続。MarkdocContentのresolved themeを渡す。本文のprose CSSによるsvg/table/formの破壊、overflow、dark mode、文字色、フォーカス、スクリーンリーダー、キーボード、reduced-motionを確認する。全図でalt、タイトル/単位/凡例（必要な場合）、データ根拠の説明を保持する。SVG marker等はインスタンス間で衝突させない。

### 5.4 Keystaticと編集

apps/web/lib/markdoc-components.tsx は現在callout/diagram/math/podcastPlayerの編集用定義がある。visual/graphics/modelのwrapper、chart/graphを追加する。engine/version/altを明示、JSONは文字列としてlosslessに編集できる形式を選ぶ。Keystaticの現行schema/editorでfence本文を保存・復元できるか最初にround-trip spikeを実施。未対応の場合は編集画面で勝手に構造を変換・削除しないようガードし、GitHubでのraw Markdoc編集を案内する。previewは原則同じ上流parserを用いる。実行コードや外部リソースを許さない。未知versionを既知versionへ書き換えない。

## 6. コンテンツ記述例と作者運用

~~~mdoc
{% visual engine="article-visual" version="1" alt="処理の流れ" %}
```json
{
  "type":"sequence",
  "title":"入力から出力までの処理",
  "mode":"steps",
  "items":[{"label":"入力"},{"label":"検証"},{"label":"出力"}]
}
```
{% /visual %}
~~~

graphics / model の完全な記述例とschemaは上流PRの設計書を参照する。知識本文を正とし、図のためだけに根拠のない数値や因果を加えない。概念図、測定値、予測、数理モデルの仮定を区別する。数値を示す場合は単位と出典または仮定を記載する。文章を単にカードで反復する図は不要。

記事作成Agent Skillは既存規約に従い knowledges に置く（本PRではknowledgesを変更しない）。提案する skill は markdoc-visualization。

~~~text
markdoc-visualization/
  SKILL.md                       # 選択の手順・検証・禁止事項
  references/
    visual-selection.md          # 意味構造→図の選び方
    visual-spec.md               # 上流仕様への参照、対応版
    graphics-spec.md
    model-spec.md
    examples.md                  # 短い有効例
    failure-cases.md             # 誤った因果、過密、偽のデータ、誤解釈
    rubric.md                    # 図解品質の評価
~~~

仕様ファイルは上流versionに対応する機械可読schema/fixturesへのリンクと利用上の注意を中心にし、文法の二重管理をしない。既存のarticle-section-visualsスキルは見出しsidecar作成のため維持し、本文内図解のスキルへ必要に応じリンクする。podcastの音声生成パイプラインには図解のJSONをそのまま読み上げさせない。記事のtext抽出、見出し/treemap抽出、検索索引、台本生成にタグ内部JSONが混入しないことをテストし、タイトル/alt/captionの取り扱いを明示する。

生成フロー: 本文確定 → 空間的表現が有用な論点を選ぶ → 既存Markdown表/chart/diagramを優先 → visual/graphics/modelから適切な型を選ぶ → payload作成 → strict validate → preview → 本文との整合性チェック → PR。LLMはbuild/runtimeでは起動しない。

## 7. CIとコンテンツ検証

上流server-safe parserを共通利用するvalidatorを追加する。配置候補 scripts/markdoc-visualizations/validate.ts（既存section-visuals validatorとは責務を分ける）。Markdoc ASTのタグを探索し、実際のrenderと同じfence policy、config、versionで検証する。literalなmdocコード例は誤検出しない。エラーにファイル、行、タグ、version、path/codeを含め、他のノートをまとめて確認できる。既存文書を無関係にfailさせず、新タグ導入時点でstrictとする。CIは変更対象を優先し、全件チェックも用意する。private contentを公開CIのログやアーティファクトに含めない。

検証項目:

| 層 | 受け入れ条件 |
| --- | --- |
| schema | upstream fixturesとsite transformで同じ有効/無効判定、未知version fallback |
| RSC/SSG | server-onlyからclient bundleを読まない、plain props、hydration警告なし |
| UI | 320/390/768/1280px、light/dark、長文日本語、全タイプの表示 |
| model | 初期値、slider/number変更、reset、ゼロ除算、複数インスタンス独立 |
| graphics | 自動配置、ID接続、合成図、矢印・文字の重なり、画面外へのはみ出し |
| adapters | lazy load、失敗時fallback、dispose、外部URL拒否 |
| 既存機能 | section visual v1、treemap、minimap、diagram、math、juken、podcast/検索抽出 |
| 編集 | Keystatic保存→再parseでpayload保持、未対応時raw編集へ誘導 |
| セキュリティ | 任意JS/HTML/URL、未知キー、prototype関連、巨大入力、計算予算を検証 |
| 公開範囲 | private/public surfaceの分離、公開fixtureにprivate本文無し |

予定コマンド: upstream pnpm test / typecheck / build、podcaster pnpm typecheck:web、pnpm --filter @podcaster/web markdoc:check-config、markdoc:check-juken、knowledge:checkoutを用いたSSG build。新しいvalidatorのコマンドは実装PRで定義する。ブラウザ確認は既存のknowledges PR previewの仕組み（docs/guides/knowledges-pr-preview.md）を利用し、必要なら公開可能なfixtureによる回帰用ページを用意する。Vercel serverless routeを追加しない。

## 8. 実装ロードマップ

| Phase | markdoc-react | podcaster / knowledges | 完了条件 |
| --- | --- | --- | --- |
| 1 | v1移管、visualタグ、互換export、demo | 同期、component map、chart/graph adapterを安全に有効化 | gardenの本文内図解、sidecar非回帰 |
| 2 | semantic v2: cycle/distribution/bottleneck/layers/heatmap/decomposition | v2をinlineで検証、各型のfixture | 六種すべての表示・検証 |
| 3 | graphics scene DSL、8基本primitiveと4自動layout | 登録・テーマ・モバイル、合成例 | 自由図とレスポンシブ表示 |
| 4 | model DSL、数式parser、依存DAG、5出力 | SSG・操作・印刷、複数モデルの検証 | インタラクティブ数理モデルの完成 |
| 5 | authoring contract、fixture、demo | validator、Keystatic、Agent Skill、rubric | AI生成からPR/previewまで再現可能 |
| 6 | 不足表現の修正・互換性確認 | 既存gardenへの図解導入（別repoのPR） | 代表12ノートをレビューし、必要箇所に図を追加 |

Phase 1の上流実装を最初にマージする。その後は段階ごとに上流実装→site同期→fixture/preview→content導入。未対応タグを先にknowledgesのmainへ入れない。新タグが既存サイトで解釈できない場合に備え、content PRとsite PRを分ける。rollbackはcontent導入分を戻すか、互換rendererを維持したままサイトを戻す。未知タグが旧版で安全にfallbackすることは仮定しない。

### 8.1 初期の実践題材

private garden の既存12ノートを、仕様の利用テストに使う（本文は公開repoへ持ち込まない）。公開テストには同型の合成例を用意する。

| 表現課題 | 最初に試す型 |
| --- | --- |
| 成長原資の価値分解 | decomposition / stackedBar |
| 需要の再帰的拡大 | cycle / model |
| まれな失敗率と試験回数 | model / curve |
| 生産工程の制約 | bottleneck / model |
| 基盤産業の階層 | layers |
| 企業の多軸比較 | heatmap |
| 技術普及の因果・時系列 | flow / sequence / cycle |
| 社会の分布の変化 | distribution / graphics |
| 享受能力と所得能力の比較 | graphics / comparison |
| 所得分配、社会的便益と採算 | model / stackedBar / metric |
| 分散と集約の構造比較 | graphics / hierarchy |
| 全体の知識地図 | 既存treemap / flow |

ノートの全節に機械的に追加するのではなく、各図の説明価値を確認する。実際の12ノートへの変更は後続のknowledges PRで行う。

## 9. レビュー・運用上の決定事項

- 共通仕様・renderer・parserの正本を独立ライブラリにする提案。移管監査とリリースの手順をレビューする。
- 既存sidecar設計を変更しない。本文タグは独立した追加機能とする。
- 公開可能な合成データとprivate文書を分離する。既存サイトのアクセス制御やVercelプロジェクトは変更しない。
- Keystaticのround-trip、既存adapterの安全なprofile、依存の配布方法は実装時に確定する。
- 各Phaseの実装・CI・視覚レビューを経てから次のPhaseに進む。本PRは設計書のみで、実装・build・動作確認はまだ行っていない。
