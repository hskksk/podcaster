# 公開プロジェクトと非公開プロジェクト

公開サイトと、自分だけが読むサイトは、別のVercelプロジェクトにする。コードは `hskksk/podcaster` の `apps/web` を共有し、環境変数 `SITE_SURFACE` で出すルートを分ける。本文の正本は `hskksk/knowledges` のままである。

Vercel Authenticationはプロジェクト単位で掛かる。公開ドメインの一部のパスだけを閉じることはできない。

## ルート

| 面 | パス | 中身 |
| --- | --- | --- |
| public | `/` | 入口 |
| public | `/podcast` | `content/ai-podcast` |
| public | `/juken` | `content/juken` |
| public | `/blog` | `content/blog` のうち `channels.site: true` |
| private | `/` | `/garden` へ移す |
| private | `/garden` | ガーデンのワークスペース |
| private | `/garden/{slug}` | 同じワークスペースで、そのエントリを開く |
| private | `/note-draft` | `content/blog` のうち `channels.note: true` |
| private | `/note-draft/{slug}` | 原稿と、note.comへ貼るMarkdown |

publicに `/garden` と `/podcast/web-clips` は出さない。privateに `/podcast`、`/juken`、`/blog`、`/api/capture` は出さない。privateの `/note` と `/note/{slug}` は `/garden` へ転送する。`/note-draft` はnote.com向けのままである。

`garden/` はweb-clipだけではない。2026-12-03時点の作業ツリーでは727ディレクトリあり、memoが660、web-clipが55、ideaが5、researchが2である。一覧は `/garden` のワークスペースに置く。左にタグと分類、上に検索、右側にタブがある。タブは「すべて」、タグまたは分類で絞った一覧、開いたエントリである。「すべて」は分類でまとめず、日付の新しい順に一列で並べる。分類はタグと同じラベルにする。ラベルの色は名前から決まり、デプロイしても変わらない。分類が無いものは「未分類」である。一覧の各行に出す本文は、書き出しの40字までである。一覧は50件ごとにページを分ける。絞り込みや検索を変えると先頭のページに戻る。検索は入力のたびに絞る。空白で区切った語は、タイトル、本文の先頭、タグ、分類、`kind` のすべてに含まれるときだけ残る。`kind` は各行のラベルにする。開いているタブはブラウザに残り、次に開いたときも戻る。

本文は `/garden/{slug}` に置く。slug はディレクトリ名である。`%` `{` `}` `#` `?` のように、URLの1セグメントにそのまま置けない文字は `_` にし、連続する `_` は1つに畳む。同じ slug になるディレクトリが複数あるときは、名前がその slug と一致するものを残し、置き換えた方にハッシュを足す。ディレクトリ名が `juken` のエントリは `/garden/juken` になり、publicの `/juken` とは重ならない。`/note-draft` ともパスが違う。

## ビルド

両プロジェクトとも、Gitリポジトリは `hskksk/podcaster`、Root Directoryは `apps/web`、Production Branchは `main` である。

| 変数 | public | private |
| --- | --- | --- |
| `SITE_SURFACE` | `public`。未設定もpublic | `private` |
| `KNOWLEDGE_INCLUDE_GARDEN` | 未設定 | `1` |
| sparse-checkout | `content`、`styles` | `content`、`styles`、`garden`、`scripts/note` |
| `KNOWLEDGE_GITHUB_TOKEN` | knowledgesのread | 同じ |
| `CAPTURE_*`、Supabaseのservice role | publicだけ | 置かない |

`SITE_SURFACE` がpublicのとき、privateのルートは `generateStaticParams` が空を返し、ページは404にする。privateのときは公開ルートを同じく404にする。未設定はpublicである。公開プロジェクトの環境変数をprivateへコピーしない。

privateのデプロイ成果物には `garden/` の本文と画像が入る。画像を含むすべてのリクエストを、Vercel Authenticationがアプリの前で止める。

## 認証

privateプロジェクトのDeployment Protectionは、範囲をAll Deployments、方法をVercel Authenticationにする。どちらもHobbyで使える。

Standard Protectionは本番ドメインを保護しない。Password ProtectionはHobbyでは使えず、使えてもデプロイ全体にしか掛からない。

共有リンクは作らない。Protection Bypass for Automationのシークレットは置かない。このシークレットを持つリクエストは認証を通過する。

読めるのは、そのプロジェクトにアクセスできるVercelアカウントである。Hobbyの個人プロジェクトなら所有者だけである。チームに他のメンバーがいる場合、そのメンバーも読める。

順序は次のとおりである。

1. privateプロジェクトを作る。
2. All DeploymentsのVercel Authenticationを有効にする。
3. 上の環境変数を入れる。
4. その後に、`garden/` を含むデプロイをする。

認証を有効にする前に、本番URLを公開しない。

## noteの下書き

`channels.note: true` の原稿はmainに置いたまま、privateの `/note-draft` に出す。noteブランチと、そのブランチ向けのpull requestは使わない。

貼り付け用のMarkdownは、今はknowledgesの `scripts/note` がnoteブランチ上の `note.md` として生成している。mainには無い。privateのビルドが `scripts/note` の `buildPaste` を `index.mdoc` に対して実行し、その結果をページに出す。生成物はGitに置かない。`scripts/note` は `errors.ts` と `paste.ts` に閉じており、sparse-checkoutにこのディレクトリを足せば足りる。

`distribution.note` はmain上の印として残し、`/note-draft/{slug}` に表示する。noteブランチへのマージで `published` に書き戻すworkflowは止める。note.comへ出した記録は、mainのfrontmatterを更新して残す。

zennブランチは残す。Zennがそのブランチを読んで公開する。閲覧用のサイトではない。

## デプロイ

knowledgesのmainへのpushで、次のプロジェクトだけを再ビルドする。

| 変更 | public | private |
| --- | --- | --- |
| `content/ai-podcast/**`、`content/juken/**` | 再ビルド | しない |
| `content/blog/**`、`styles/**` | 再ビルド | 再ビルド |
| `garden/**` だけ | しない | 再ビルド |

`content/blog` の1件が `channels.site` と `channels.note` の両方を持つことがある。パスでは分かれないので、`content/blog/**` は両方を再ビルドする。

プレビューは、今の `knowledges-preview/<branch>` を両方のプロジェクトがビルドする。private側のプレビューもAll Deploymentsの認証の対象になる。`garden/**` だけのpull requestでも、このブランチを更新する。PRコメントは、差分に `content/` か `styles/` があればpublicのプレビューURLを、`garden/` があればprivateのプレビューURLを書く。

## 実装順

1. podcasterに `SITE_SURFACE` を入れる。publicではprivateのルートを生成せず、`/garden` をpublicから外す。公開プロジェクトの見た目は変えない。
2. privateの一覧、`/garden/{slug}`、`/note-draft` を足す。貼り付け文は `buildPaste` の結果と一致させる。
3. Vercelにprivateプロジェクトを作り、認証を先に有効にしてからデプロイする。公開URLに `garden/` の本文が無いことを確認する。
4. knowledgesにprivate用のdeploy hookを足す。`garden/**` のpull requestでもpreviewブランチを更新し、privateのプレビューURLをコメントする。
5. `/note-draft` で貼り付けを確認したあと、`distribute-note.yml` のブランチ配送と `note-published-writeback.yml` を止める。

## 採用しなかった案

公開ドメインの一部パスにBasic認証を掛ける案は採らない。Password Protectionはパスを指定できず、Hobbyでは使えない。middlewareのBasic認証では、本文が公開ビルドの中に残る。

公開プロジェクト全体にVercel Authenticationを掛ける案も採らない。`/podcast`、`/juken`、`/blog` が読めなくなる。
