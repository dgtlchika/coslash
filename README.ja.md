<p align="center">
  <a href="https://coslash.io"><img src="frontend/public/brand/coslash-logo.svg" alt="coSlash" height="72"></a>
</p>

<p align="center"><strong>あらゆるエージェントセッションを検索して、再開できる。</strong></p>

<p align="center">
  <a href="https://github.com/centauri-ai/coslash/actions/workflows/ci.yml?query=event%3Amerge_group"><img src="https://github.com/centauri-ai/coslash/actions/workflows/ci.yml/badge.svg?event=merge_group" alt="CI"></a>
  <a href="collector/go.mod"><img src="https://img.shields.io/badge/Go-1.26.10-00ADD8?logo=go" alt="Go 1.26.10"></a>
  <a href="frontend/.nvmrc"><img src="https://img.shields.io/badge/Node-24.21.0-339933?logo=node.js&logoColor=white" alt="Node 24.21.0"></a>
  <a href="https://github.com/centauri-ai/coslash/releases"><img src="https://img.shields.io/github/v/release/centauri-ai/coslash" alt="Latest release"></a>
  <a href="https://github.com/centauri-ai/coslash/releases"><img src="https://img.shields.io/github/downloads/centauri-ai/coslash/total.svg" alt="Downloads"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/centauri-ai/coslash" alt="License"></a>
</p>

<p align="center"><a href="README.md">English</a> | 日本語</p>

coSlash は、コーディングエージェントのセッションを1つのボードに集約します。**あらゆるエージェント
ハーネス、あらゆるマシン、ローカルでもリモートでも。** どのエージェントがあなたの対応を待って
いるかを確認し、変更点をキャッチアップし、コンテキストを引き継いで作業を再開できます。

coSlash は無料のオープンソースで、[MIT ライセンス](LICENSE)のもとで提供されています。

アプリ内では全期間のセッション内容を検索でき、
`coslash search "why did we choose the merge queue"` を実行すれば、ランク付けされたセッションと
意思決定を取得できます。検索はモデルや API キーなしでローカルに実行されます。

![サンプルセッションのテーブルビューとボードビュー、その後にリポジトリ検索](docs/media/list-and-board.gif)

## なぜ coSlash か？

- **見るべき場所が分かる。** エージェント、マシン、リポジトリ、ブランチを横断して、どのセッションが
  アクティブか、あなたの回答待ちか、もう動いていないかを確認できます。SSH 設定からリモートホストを
  追加すれば、そのセッションも同じリストに加わります。
- **トランスクリプトを全部読まなくてもキャッチアップできる。** セッションを開けば、目標、意思決定、
  変更されたファイル、サブエージェント、トークンとコストの内訳を確認できます。各意思決定には、
  その決定が生まれたターンへのリンクが付いています。
- **中断したところから再開できる。** 元のセッションを再開するか、ハンドオフで新規に始めるか、
  インストール済みの別のエージェントに作業を送れます。

**対応エージェント:** Claude Code、Codex / ChatGPT、Cursor、OpenCode、Pi、Grok Build。

**アーリープレビュー:** macOS、Linux（amd64 および arm64）、Windows 11 amd64。エージェントの機能は
プラットフォームによって異なります。デスクトップ、CLI、SSH のサポート状況（再開の制限を含む）は
[サポート表](docs/install.md#supported-agents-and-platforms)を参照してください。

## はじめに

coSlash はアカウントも、Go や Node のインストールも不要です。

**macOS / Linux**

```sh
curl -fsSL https://coslash.io/install.sh | bash
```

**Windows**

```powershell
irm https://coslash.io/install.ps1 | iex
```

インストール後、インストーラが表示する起動コマンドを実行してください。
coSlash はブラウザでローカル UI を開きます。
Homebrew、ヘッドレスサーバー、アップデートについては[インストールガイド](docs/install.md)を参照してください。

coSlash には、対応エージェントのセッションが少なくとも1つ必要です。
セッションが表示されない場合は、リポジトリ内でエージェントを1ターン実行するか、
`coslash doctor` で診断してください。
セットアップ時のエラーについては[トラブルシューティング](docs/troubleshooting.md)を参照してください。

## エージェントやターミナルから使う

プラグインをインストールすると、Claude Code や Codex が過去の作業を見つけて引き継げるようになります：

```sh
claude plugin marketplace add centauri-ai/coslash#stable && claude plugin install coslash@centauri-ai
```

```sh
codex plugin marketplace add centauri-ai/coslash --ref stable && codex plugin add coslash@centauri-ai
```

その他のエージェントについては[エージェントスキル](docs/agents.md#agent-skills)を参照してください。
coSlash の実行中は、同じコマンドをどのターミナルでも使えます：

```sh
coslash search "why did we choose the merge queue"   # ranked sessions and decisions
coslash sessions --agent codex --limit 5             # recent Codex sessions
coslash handoff claude:<session-id>                  # print a session's handoff
coslash send claude:<session-id> --to codex -- "Finish the open items"
coslash review claude:<session-id> --with codex      # read-only review of the session
```

`send` はハンドオフとあなたのタスクを相手のエージェントに渡し、そのエージェントはセッションの
リポジトリで自身のツールを使って作業します。`review` は読み取り専用のレビュアーにセッションの
コンテキストとリポジトリへのアクセスを与えます。そのプロンプトには、記録されたファイル編集と
コミットへの参照が含まれます。ローカルの OpenCode、Cursor、Pi、Grok のレビューでは、ステータスと
ステージ済み・未ステージの差分の範囲を絞ったスナップショットも渡されます（コミットの差分は
含まれません）。Claude Code と Codex には Git スナップショットは付加されません。詳細は
[コマンドリファレンス](docs/agents.md#command-reference)を参照してください。
Claude Code や Codex の中では、セッション ID を省略すると現在のセッションが使えます
（例：`coslash send --to codex -- "Finish the open items"`）。

## あなたのデータ

coSlash はアカウント不要で、テレメトリも使用しません。
トランスクリプトは読み取るだけで、変更しません。

AI 合成はデフォルトでオフです。有効にすると、coSlash は派生したセッションの事実を、あなたが
選んだエージェント CLI とそのアカウント経由で送信します。有料モデルでは料金が発生する場合が
あります。マシンの外に出る情報、ローカルストレージ、削除の管理については
[データとプライバシー](docs/data-and-privacy.md)を参照してください。

## その他

- [インストール、アップデート、アンインストール](docs/install.md)
- [エージェントスキルと CLI コマンド](docs/agents.md)
- [Hub CLI とエージェントの Hub 接続](docs/hub-cli.md)
- [AI 合成とモデルのオプション](docs/synthesis.md)
- [トラブルシューティング](docs/troubleshooting.md)
- [コントリビューションとソースビルド](CONTRIBUTING.md)
- [セキュリティポリシー](SECURITY.md) · [MIT ライセンス](LICENSE)

バグ報告は [Issues](https://github.com/centauri-ai/coslash/issues) から歓迎します。
投稿前にトランスクリプト、プロンプト、プライベートなパスを伏せてください。
招待されていないプルリクエストは受け付けていません。プロジェクトの方針については
[Contributing](CONTRIBUTING.md) を参照してください。
