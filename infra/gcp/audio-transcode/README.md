# GCP IaC — `audio-transcode` Cloud Run Job

Terraform で Artifact Registry・Cloud Run Job・Supabase 用 invoker SA を定義する。

| 正本 | 置き場 |
|------|--------|
| **Terraform の実行** | Terraform Cloud の VCS-driven workflow（PR で speculative plan、`main` マージで run） |
| **Terraform 変数** | [Terraform Cloud](./TFC.md) の variable set `podcaster-audio-transcode` |
| **CLI 接続先** | ルート **`.env`** の `TF_CLOUD_*`（初回確認・import 時。日常 run は VCS 設定。[TFC.md](./TFC.md#cli-接続の環境変数)） |
| **state（tfstate）** | Terraform Cloud（ローカルに state を置かない） |
| **Edge / Cloud Build** | ルート **`.env`** の `GCP_*`（TFC の `project_id` と同値） |

設計: [audio-transcode-cloud-run.md](../../../docs/architecture/audio-transcode-cloud-run.md)

## 前提

- リポジトリルートで `mise install`（`terraform` / `gcloud` — [`.mise.toml`](../../../.mise.toml)）
- Terraform Cloud: VCS-driven workspace **`podcaster-audio-transcode`**（GitHub `hskksk/podcaster` 接続、手順 [TFC.md](./TFC.md)）。Organization 既定 `hskksk`（CLI 接続時は `.env` の `TF_CLOUD_ORGANIZATION`）
- CLI から TFC に接続するときだけ `terraform login`
- **Execution mode = Remote**（state も plan/apply も TFC。手元の GCP ADC は不要）
- GCP プロジェクトで Billing 有効

## 1. 初回セットアップ

### 1.1 Terraform Cloud

[TFC.md § Workspace](./TFC.md#workspace-の作り方) どおり GitHub 接続の workspace を 1 つ作成し、**[Variable set](./TFC.md#variable-set必須セットアップ)** に `project_id` と SA JSON を登録する。PR の speculative plan と `main` マージ後の run は Terraform Cloud の VCS-driven が行う（GitHub Actions は TFC に接続しない）。

### 1.2 ルート `.env`（CLI 接続先 + Edge + gcloud）

TFC の `project_id` / `region` / `job_name` と **同じ値**を [`.env.example`](../../../.env.example) 参照してルート `.env` に書く（Git にコミットしない）。CLI から TFC に接続するときの接続先も同じ `.env` に置く。

```bash
# 例（値は各自）
TF_CLOUD_ORGANIZATION=hskksk
# TF_CLOUD_PROJECT=podcaster
TF_WORKSPACE=podcaster-audio-transcode

GCP_PROJECT_ID=...
GCP_REGION=asia-northeast1
GCP_RUN_JOB_NAME=audio-transcode
# GCP_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'  … apply 後 §3.1（1 行・シングルクォートで囲む）
```

Cloud Build や IAM 用シェルでは:

```bash
source scripts/gcp-env.sh   # GCP_PROJECT_ID / GCP_REGION などを export
```

Terraform は `.env` を自動で読まない。CLI で TFC に接続するとき（初回確認・import）だけ、Terraform を実行するシェルで `set -a; source .env; set +a` などで export する（スタックのディレクトリからは `source ../../../.env`）。日常の VCS-driven run は workspace の VCS 設定を使い、`.env` を読まない。入力変数（`project_id` など）は **TFC の variable set** を読む。

### 1.3 Terraform 初期化（CLI 接続時）

初回確認・import で CLI を使うときだけ。日常の plan / apply は TFC の VCS-driven run で行う。

```bash
cd infra/gcp/audio-transcode
set -a
source ../../../.env
set +a
terraform login
terraform init
```

## 2. GCP インフラ（2 段階 apply）

初回ブートストラップで `terraform` / `gcloud` を CLI 実行するときは、先に root `.env` を読み込んでおく（§1.3、または `source scripts/gcp-env.sh`）。

### 2.1 Artifact Registry と SA のみ（Job はまだ）

`image` が未ビルドでも通るよう、Job 以外だけ作る。

```bash
cd infra/gcp/audio-transcode

terraform apply \
  -target=google_project_service.required \
  -target=google_artifact_registry_repository.podcaster \
  -target=google_service_account.runner \
  -target=google_service_account.invoker \
  -target=google_artifact_registry_repository_iam_member.runner_pull \
  -target=google_project_iam_custom_role.transcode_invoker
```

Job 本体と invoker の **Job IAM**（`google_cloud_run_v2_job_iam_member.invoker`）は §2.3 のフル apply で作成する。

### 2.2 コンテナイメージ

TFC の `project_id` / `region` と揃った **`.env`** で build する。

#### Cloud Build の IAM（初回のみ）

`gcloud builds submit` は **ログイン中の Google アカウント**に権限が必要。ソースを `gs://<project>_cloudbuild/` に上げる段階で `PERMISSION_DENIED` になる場合は、**プロジェクトの Owner** が次を実行する（または Console → IAM）。

```bash
cd services/audio-transcode
source ../../scripts/gcp-env.sh

YOUR_EMAIL="$(gcloud config get-value account)"

gcloud services enable cloudbuild.googleapis.com artifactregistry.googleapis.com \
  --project="$GCP_PROJECT_ID"

gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="user:${YOUR_EMAIL}" \
  --role="roles/cloudbuild.builds.editor"

PROJECT_NUMBER="$(gcloud projects describe "$GCP_PROJECT_ID" --format='value(projectNumber)')"
gcloud projects add-iam-policy-binding "$GCP_PROJECT_ID" \
  --member="serviceAccount:${PROJECT_NUMBER}@cloudbuild.gserviceaccount.com" \
  --role="roles/artifactregistry.writer"
```

確認:

```bash
gcloud config set project "$GCP_PROJECT_ID"
gcloud auth print-access-token >/dev/null && echo "gcloud ok"
```

Terraform の `-target` apply で `cloudbuild.googleapis.com` も有効化される。API だけ有効で IAM が無いと同じエラーになる。

#### build

```bash
# 上記 IAM ブロックで cd services/audio-transcode && source ../../scripts/gcp-env.sh 済みなら

gcloud builds submit \
  --project "$GCP_PROJECT_ID" \
  --config cloudbuild.yaml \
  --substitutions=_REGION="$GCP_REGION",_REPOSITORY=podcaster,_IMAGE=audio-transcode,_TAG=latest \
  .
```

§2.3 のフル apply 前に TFC `project_id` が実値であること（`image` 行は不要。URI は `project_id` から組み立てる）。

### 2.3 Cloud Run Job 込みのフル apply

Cloud Build 済みなら、Job を含む変更を `main` にマージして Terraform Cloud の VCS-driven run でフル apply する（Manual apply の workspace では run の plan を確認してから apply）。TFC の `project_id` がプレースホルダのままだと Artifact Registry 403 になる。

run が一度も無い workspace では、接続確認として CLI から `terraform apply` を 1 回だけ実行してもよい（`cd ../../infra/gcp/audio-transcode` して `.env` を読み込んだシェル）。日常の変更は VCS-driven run を使う。

state は Terraform Cloud に記録される。ローカルに `terraform.tfstate` はできない（`.gitignore`）。

## 3. Supabase 連携

Terraform は **GCP リソース**だけ作る。Edge が Cloud Run を呼ぶ設定は **Supabase Edge Secrets**（+ トランスコードの ON/OFF は **`podcast_config`**）に載せる。

### 3.0 Terraform output を控える

CLI で TFC に接続する（`.env` を読み込んでおく）。

```bash
cd infra/gcp/audio-transcode
set -a
source ../../../.env
set +a
terraform output
terraform output -raw invoker_service_account_email
terraform output -json gcp_edge_env
```

`gcp_edge_env` が TFC 変数と `.env` の `GCP_*` と一致していることを確認する。

### 3.1 Edge Function Secrets — GCP（認証 + Run Job の向き先）

| Secret / env 名 | 内容 |
|-----------------|------|
| **`GCP_SERVICE_ACCOUNT_JSON`** | invoker SA（`terraform output -raw invoker_service_account_email`）の JSON 鍵全文（`.env` では `jq -c` の 1 行をシングルクォートで囲む） |
| **`GCP_PROJECT_ID`** | TFC workspace `project_id` と同値（省略時は SA JSON の `project_id` フィールド） |
| **`GCP_REGION`** | TFC `region` または default `asia-northeast1` |
| **`GCP_RUN_JOB_NAME`** | TFC `job_name` または default `audio-transcode` |

| 項目 | 内容 |
|------|------|
| **誰が読む** | `job-worker` 内 `render_audio` → `_shared/transcode/` |
| **置き場（本番）** | Supabase Dashboard → **Project Settings** → **Edge Functions** → **Secrets**（CLI の `supabase secrets set` でも可） |

本番 Edge には **`GEMINI_API_KEY`** も同じ画面で設定する（TTS / 台本生成用）。`pnpm deploy` と GitHub Actions の deploy ワークフローは **Secrets を更新しない**。

鍵を作る:

```bash
cd infra/gcp/audio-transcode
source ../../../scripts/gcp-env.sh
INVOKER="$(terraform output -raw invoker_service_account_email)"
gcloud iam service-accounts keys create /tmp/podcaster-invoker.json \
  --iam-account="$INVOKER" \
  --project="$GCP_PROJECT_ID"
```

**リモート（本番）**: Dashboard（または `supabase secrets set KEY=value`）で上記 4 キーを登録。**deploy / CI 経由では載せない。**

**ローカル**（`pnpm functions:serve`）: ルート `.env` に `GEMINI_API_KEY` と同じ 4 キー。Studio の Edge Secrets はローカル Docker には自動で入らない。

鍵ファイルは git に含めず、設定後削除してよい。`GCP_PROJECT_ID` も **`.env` / Secrets のみ**（`config.toml` や `podcast_config` には載せない）。

### 3.2 トランスコード設定 — `config.toml` → `podcast_config`

TTS や `image.*` と同じ経路。**ルート [`config.toml`](../../../config.toml)** の `[audio]` / `[audio.transcode]` を `seed-config.ts` が **`public.podcast_config`** に upsert する。

GCP 準備完了後、例:

```toml
[audio]
delivery_format = "m4a"

[audio.transcode]
enabled = true
bitrate_kbps = 128
container = "m4a"
```

反映:

```bash
pnpm seed:config
# または deploy 末尾でも同じ seed が走る
pnpm deploy
```

ローカル Supabase: `TARGET=local pnpm seed:config`

| `podcast_config` key | `config.toml` |
|----------------------|---------------|
| `audio.delivery.format` | `[audio] delivery_format` |
| `audio.transcode.enabled` | `[audio.transcode] enabled` |
| `audio.transcode.bitrate_kbps` | `[audio.transcode] bitrate_kbps` |
| `audio.transcode.container` | `[audio.transcode] container` |

Studio / ad hoc SQL はデバッグ用。日常は `config.toml` を正本にする。

### 3.3 Edge Functions のデプロイ

transcode コードは **`job-worker`** と **`external-operation-poller`**。

```bash
pnpm deploy
# または:
supabase functions deploy job-worker external-operation-poller --no-verify-jwt
```

main マージ後の CI deploy でもよい（当該 functions が含まれること）。

### 3.4 スモーク

1. Edge Secrets（§3.1）と `podcast_config` の transcode 有効化（§3.2）が揃っている  
2. 記事を 1 本 ingest（events パイプライン）  
3. `jobs.external_operations` に `projects/.../executions/...`、Storage に `audio/{episodeId}/{jobId}.m4a`、RSS enclosure の length ≠ 0  

```bash
TARGET=remote pnpm cli status <article_id>
TARGET=remote pnpm pipeline:status
```

### 3.5 どこに何を置くか

| 設定 | 正本 | Git |
|------|------|-----|
| Terraform `project_id` 等 | **TFC variable set** | 載せない |
| `audio.transcode.*` / `audio.delivery.format` | **`config.toml`** → `seed:config` | `config.toml` のみ |
| `GCP_*`（Edge + gcloud） | ルート **`.env`** → deploy / `gcp-env.sh` | 載せない |
| tfstate | Terraform Cloud | いいえ |
| `.tf` リソース定義 | Git | はい |

## 4. イメージ更新（再デプロイ）

1. `gcloud builds submit`（§2.2 と同じ。`:latest` 固定なら TFC 変数変更は不要）
2. Cloud Run Job は `lifecycle.ignore_changes` で image 差分を Terraform が無視する — **push するだけ**で次回 Execution から新イメージ
3. Edge / `podcast_config` の変更があるときだけ `pnpm deploy`

## 5. 変更の流れ（日常）

1. `.tf` を PR で変更（変数は TFC variable set / 必要なら `.env` の `GCP_*` も同期）
2. PR で CI の `fmt` / `init -backend=false` / `validate` と、Terraform Cloud の speculative plan を確認する（destroy / replace がないこと、意図した差分だけであること）
3. `main` にマージする。Terraform Cloud の VCS-driven run が走る。Manual apply の workspace では plan を確認してから apply する。Auto-apply の workspace では規約どおり適用する（destroy / replace は自動適用しない）
4. TFC 変数や output が変わったら `.env` / Supabase Edge Secrets（§3.1）を更新する

GitHub Actions や手元の CLI から日常の plan / apply は行わない。

## 参考

- [TFC.md](./TFC.md) — state・variable set・CLI 接続環境変数・VCS-driven run・認証の挙動
- Terraform Cloud workspace の VCS 設定 — GitHub `hskksk/podcaster`、working directory `infra/gcp/audio-transcode`、tracked branch `main`
