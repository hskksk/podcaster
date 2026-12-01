# Delta Sharing と OpenSharing の技術調査

調査基準日: 2026-12-01

## 要点

- **Delta Sharing** は、主に Delta Lake テーブルを組織・クラウド・分析ツールの境界を越えて読み取り共有するための REST プロトコル。データ本体をコピーせず、共有サーバーがアクセスを認可した後、受信側がオブジェクトストレージからデータを読む。
- **OpenSharing** は Delta Sharing を基礎に Linux Foundation AI & Data のもとで公開された発展形。テーブルに加えて Volume、Agent Skill、ML Model を仕様化し、Iceberg REST Catalog 対応やオンプレミス／プライベートクラウドも目標に含める。
- ただし、**仕様で定義された範囲と、公開サーバー・コネクター・Databricks 製品で使える範囲は同じではない**。公開 OpenSharing リポジトリは、現時点でコネクターがテーブル共有をサポートし、Volume・Model・Agent Skill の対応は進行中と説明している。Databricks 製品の一部アセット共有は Databricks-to-Databricks に限定される。
- 「Open Sharing」は、OpenSharing というプロジェクト名のほか、Databricks の外部利用者向け共有方式 **Databricks-to-Open sharing** を指すことがある。後者は Unity Catalog 上の Databricks 実装であり、OSS 自主管理サーバーと同一ではない。
- 既存 Delta テーブルを複数の外部分析ツールへ読み取り共有する用途では Delta Sharing が成熟した選択肢。モデルやスキルなどを含むデータ／AI資産の共通共有基盤を検討する場合は OpenSharing の仕様と製品実装を分けて評価し、利用予定の資産タイプごとに実装状況を実証する。

## 1. 何を共有するプロトコルか

### Delta Sharing

Delta Sharing は、データ提供者 (provider) が管理する Share / Schema / Table を、受信者 (recipient) に読み取り専用で公開するオープンな REST プロトコルである。提供者は元のクラウドストレージ上のデータを保ったまま共有し、受信者は Pandas、Spark、BI ツールなどの対応クライアントからアクセスする。プロトコルは探索・メタデータ取得・テーブル読み取り等の API と、応答形式を定義する。[仕様書](https://github.com/delta-io/delta-sharing/blob/main/PROTOCOL.md) は Delta テーブルとその上の View を中心に設計されている。

テーブルのスナップショットに加え、提供者が履歴共有を有効にした場合の Time Travel、Change Data Feed (CDF)、Spark Structured Streaming による読み取りも可能。共有先から元テーブルへ書き込む機能ではない。[Delta Lake の読み取りガイド](https://docs.delta.io/delta-sharing/) は、履歴共有を前提とした CDF・ストリーミングの条件を説明している。

### OpenSharing

OpenSharing は Delta Sharing の基盤を拡張し、Share → Schema → Asset の階層で複数種の資産を扱うプロトコルとして公開されている。2026年6月10日に Linux Foundation AI & Data のプロジェクトとして発表された。[プロジェクト仕様](https://github.com/OpenSharing-IO/OpenSharing) では、次を区別している。

| 資産 | プロジェクト上の状態 | 意味 |
|---|---|---|
| Table | 仕様化 | Delta Lake、Apache Iceberg、Parquet の構造化テーブル |
| Volume | 仕様化 | 文書・メディア・埋め込み等を含む任意形式ファイルのディレクトリ |
| AgentSkill | 仕様化 | AgentSkills 仕様に沿う、ファイル群として配布する再利用可能なエージェント能力 |
| Model | 仕様化 | バージョン等のメタデータを伴う機械学習モデル成果物 |
| Agent、Page | コミュニティ提案 | 呼び出し可能なエージェント、用語・指標等の意味情報。初期仕様とは成熟度が異なる |

OpenSharing のリポジトリは Apache 2.0 ライセンスを掲げ、どの準拠実装も参加可能な仕様としている。一方、仕様化は相互運用を目指すインターフェースの定義であり、全資産タイプを扱う実用サーバーやクライアントが完成済みという意味ではない。[README](https://github.com/OpenSharing-IO/OpenSharing#connectors) は、既存 Delta Sharing クライアントとの互換性を示す一方、現在のコネクターはテーブル共有に対応し、Volume・Model・Agent Skill 対応は進行中と明記する。

## 2. アクセスの流れとセキュリティ境界

両方式の基本モデルは「制御面で認可し、データ面はストレージから直接読む」ことにある。

1. 提供者が共有対象と受信者を登録し、アクセス権を付与する。
2. 受信者はプロファイル等の資格情報で共有サーバーに認証し、共有可能な資産を探索してメタデータを取得する。
3. クライアントは共有サーバーからファイル単位の事前署名 URL、または対象ロケーションに範囲を限定した一時クラウド資格情報を受け取る。
4. クライアントがオブジェクトストレージへ直接接続してデータを読む。共有サーバーは通常、データ転送経路には入らない。

Delta Sharing 仕様は URL-based access と directory-based access を定義する。前者はファイルごとの URL、後者は一時資格情報でテーブルの Delta ログとデータファイルをストレージ API から読む方式である。サーバーの `accessModes` とクライアント能力に応じて選択する。[プロトコルのアクセスモード](https://github.com/delta-io/delta-sharing/blob/main/PROTOCOL.md#access-modes) を参照。

この設計はデータ複製を避けるが、共有サーバーがストレージ認可、資格情報の範囲と寿命、受信者の失効を適切に制御する必要がある。データ面が直接接続になるため、受信者から提供者ストレージへのネットワーク到達性、クラウド間通信料、資格情報漏えい時の有効期間も設計事項になる。「ゼロコピー」は「転送料やネットワーク設定が不要」「受信者が複製を作れない」「アクセス後もデータを回収できる」という意味ではない。読み取られたデータの二次利用・保存は契約、受信側管理、監査の課題として別途扱う。

Databricks-to-Open sharing では、外部受信者に長期 bearer token を持つ資格情報ファイルを配布する方法のほか、OIDC federation による短命 OAuth token がある。[Databricks の OIDC 説明](https://docs.databricks.com/aws/en/delta-sharing/create-recipient-oidc-fed) では、受信者 IdP が JWT を発行し、提供者側の federation policy が issuer と利用主体を制御する。OIDC は受信者の既存 IdP・MFA ポリシーを活かしやすい一方、初期設定と組織間 ID 連携が必要。bearer token は導入しやすい反面、配布経路、保管、期限、ローテーションを厳格に管理する必要がある。

## 3. 用語の整理

| 用語 | この調査での意味 | 実装・対象 |
|---|---|---|
| Delta Sharing | Delta Sharing REST プロトコルと、その OSS クライアント・実装群 | テーブル共有を中心とする既存エコシステム |
| OpenSharing | Linux Foundation AI & Data のオープン仕様・OSS プロジェクト | Delta Sharing を基礎に、資産モデルと相互運用範囲を拡張 |
| Databricks OpenSharing | Databricks 製品内で Unity Catalog 等と連携する共有機能 | 商用実装。ガバナンス・監査・Marketplace 等との統合を含む |
| Databricks-to-Open sharing / open sharing | Databricks の Unity Catalog から、Databricks 以外の受信者へ共有する方式 | Databricks が運営する OpenSharing サーバー。外部受信者に資格情報を発行 |
| Databricks-to-Databricks sharing | Unity Catalog を持つ Databricks 間での共有方式 | Databricks 製品間の連携。open sharing と資格情報モデル・共有できる資産が異なる |

Databricks の現行ドキュメントは、Unity Catalog 上の共有を Databricks-to-Open と Databricks-to-Databricks に分けている。[OpenSharing 概要](https://docs.databricks.com/aws/en/opensharing) によれば、ノートブック、Unity Catalog Volume、モデル、Agent Skill 等の一部資産は Databricks-to-Databricks のみで、外部受信者向けプロトコルではない。したがって「OpenSharing 対応」を確認する際は、**どの提供サーバー、受信プロトコル、資産タイプ、クライアントの組合せか**まで特定する。

## 4. 技術比較

| 観点 | Delta Sharing | OpenSharing |
|---|---|---|
| 中心課題 | Delta Lake テーブルの組織間読み取り共有 | テーブルに加え、ファイル・AI 関連資産を含む共通共有モデル |
| 資産モデル | Share → Schema → Table | Share → Schema → Asset。Table / Volume / AgentSkill / Model を仕様化 |
| テーブル形式 | 主に Delta Lake テーブル | 仕様は Delta Lake、Iceberg、Parquet を掲げる。Databricks 製品では共有条件や Iceberg reads 等に依存 |
| データアクセス | REST API + ストレージ直接読取。URL と一時資格情報による方式 | 共有・資格情報発行の考え方を継承し、各 Asset API へ拡張 |
| 読取機能 | Snapshot、履歴共有時の Time Travel / CDF、Spark streaming 等 | テーブルでは Delta Sharing 互換性を維持する方向。新資産の読み取り実装はコネクターごとに確認が必要 |
| プロジェクト | Delta Sharing OSS リポジトリはコネクターに加え、旧参照サーバーも掲載 | Linux Foundation AI & Data プロジェクト、Apache 2.0。プロジェクト仕様とベンダー製品の両方がある |
| 自主管理サーバー | OSS クライアント・サーバー実装がある。Delta Sharing リポジトリは旧参照サーバーを非推奨化 | OpenSharing Server が推奨される。公開 README が示す資産・コネクター対応の成熟度は、仕様全体より狭い |
| 適する状況 | 既存 Delta テーブルを多数の分析・BI クライアントへ読み取り共有 | テーブルとAI資産の統合共有を将来見据える、または Iceberg / オンプレミス等の拡張を評価する |

## 5. 実装成熟度と採用時の注意

### OSS と Databricks 製品を分けて PoC する

Delta Sharing の GitHub README は、リポジトリ内の旧 Delta Sharing reference server を非推奨とし、新規サーバー構築には OpenSharing Server を推奨している。[Delta Sharing リポジトリ](https://github.com/delta-io/delta-sharing) は OpenSharing Server が Delta Sharing クライアント互換で、S3、ADLS、GCS、Cloudflare R2 の Delta テーブルを対象とすることも記載する。つまり、現在の推奨サーバー実装名と既存の Delta Sharing クライアント／プロトコルを分けて理解する必要がある。

OpenSharing の仕様には Volume、AgentSkill、Model、Iceberg 等が記載されるが、公開リポジトリ自身が新資産のコネクターを「進行中」としている。Databricks 製品ドキュメントでも、外部のオープン受信者に共有する場合と Databricks-to-Databricks の場合で資産に差がある。さらに Databricks のテーブル共有では、Delta 機能によって共有に履歴が必要だったり、受信側コネクター／Runtime の最低バージョンが定められたりする。[機能サポート表](https://docs.databricks.com/aws/en/opensharing) を対象の機能・環境で確認する。

最低限、次を実データと実際の受信クライアントで検証する。

- 提供者のカタログ、テーブル形式、Delta 機能、履歴共有や CDF の要否
- 受信者側エンジン・コネクターのバージョン、必要なフォーマット／機能の対応
- 署名 URL と directory-based access のどちらを利用し、保管庫・ネットワーク・ファイアウォールで何を許可するか
- credential の TTL、失効・ローテーション、受信主体の追加削除、監査ログ、受信者によるローカル複製の扱い
- クロスクラウド／リージョン転送費、ソース側レート制限、利用者の同時実行によるストレージ負荷
- Volume / Model / AgentSkill は、デモや仕様記述ではなく、採用するサーバーとクライアント間で発見・認可・読取・失効まで通るか

### 選択の目安

1. **テーブルを共有することが主目的**なら、既存クライアント互換性、テーブル履歴要件、受信側の運用容易性を基準に Delta Sharing と OpenSharing Server を PoC 比較する。新規 OSS サーバー候補では非推奨と記載された旧参照サーバーを選ばない。
2. **Unity Catalog で管理する Databricks 資産を外部組織に共有**するなら Databricks-to-Open sharing が候補。Unity Catalog のセットアップ、共有対象の制約、認証方式、課金、受信側ツールを Databricks ドキュメントに照らして確認する。
3. **Databricks 間でガバナンス付きの資産共有**をするなら Databricks-to-Databricks を評価する。外部共有方式の bearer credential file と同じ構成だと仮定しない。
4. **OpenSharing の新資産タイプが採用要件**なら、仕様があることと運用可能な製品対応を分ける。コネクターの実装状況、サーバーの配布物、バージョン、相互運用テストを受け入れ条件に含める。

## 6. まとめ

Delta Sharing は、ストレージ上の Delta テーブルを複製せずに外部へ読み取り共有する、実績のあるプロトコル／クライアントの基盤である。OpenSharing はその共有モデルをデータとAIの資産全般へ広げるオープン仕様であり、既存 Delta Sharing クライアントを活かす道筋もある。一方、2026年12月時点では新しい資産タイプのサポートがプロジェクト・サーバー・コネクター・Databricks 製品の各層で異なる。従って、名称だけで機能を判断せず、提供者から実際の受信クライアントまでの組合せと必要な資産タイプを PoC で確かめるのが採用判断の中心となる。

## 参考資料

### 仕様・OSS

- [Delta Sharing Protocol](https://github.com/delta-io/delta-sharing/blob/main/PROTOCOL.md) — REST API、認証、アクセスモード、応答形式。
- [Delta Sharing GitHub repository](https://github.com/delta-io/delta-sharing) — Python / Spark コネクターとサーバー実装の現状、OpenSharing Server の案内。
- [Delta Lake: Read Delta Sharing Tables](https://docs.delta.io/delta-sharing/) — Snapshot、Time Travel、CDF、Streaming の利用条件。
- [OpenSharing GitHub repository](https://github.com/OpenSharing-IO/OpenSharing) — 資産階層、仕様、ライセンス、コネクター対応状況。
- [OpenSharing Protocol Overview](https://raw.githubusercontent.com/OpenSharing-IO/OpenSharing/main/spec/protocols/OVERVIEW.md) — プロファイル形式・命名規則。
- [OpenSharing Roadmap](https://github.com/OpenSharing-IO/OpenSharing/blob/main/ROADMAP.md) — 資産タイプの状態。Agent / Page はコミュニティ提案として掲載。

### 製品仕様・背景

- [Databricks: What is OpenSharing?](https://docs.databricks.com/aws/en/opensharing) — 製品上の共有方式、資産対応、Delta 機能サポート表。
- [Databricks: Databricks-to-Open sharing protocol](https://docs.databricks.com/aws/en/opensharing/share-data-open) — Unity Catalog から外部プラットフォームへ共有する方式。
- [Databricks: OIDC federation for open sharing](https://docs.databricks.com/aws/en/delta-sharing/create-recipient-oidc-fed) — OIDC 認証モデル。
- [Linux Foundation: OpenSharing project announcement](https://www.linuxfoundation.org/press/linux-foundation-announces-opensharing-project-to-standardize-ai-asset-and-data-exchange) — 2026年6月のプロジェクト発表と位置付け。
