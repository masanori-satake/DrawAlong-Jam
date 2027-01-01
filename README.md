# DrawAlong-Jam

[![Version](https://img.shields.io/badge/version-v1.1.12-blue.svg)](package.json)
[![Visual Studio Marketplace](https://vsmarketplacebadges.dev/version/masanori-satake.drawalong-jam.svg?label=Marketplace&color=blue)](https://marketplace.visualstudio.com/items?itemName=masanori-satake.drawalong-jam)
[![Open VSX](https://img.shields.io/open-vsx/v/masanori-satake/drawalong-jam?label=Open%20VSX)](https://open-vsx.org/extension/masanori-satake/drawalong-jam)
[![GitHub release (latest by date)](https://img.shields.io/github/v/release/masanori-satake/DrawAlong-Jam)](https://github.com/masanori-satake/DrawAlong-Jam/releases)

<p align="center">
  <strong>Language / 言語:</strong> <a href="#english">English</a> | <a href="#japanese">日本語</a>
</p>

---

<a id="english"></a>
## English

**DrawAlong-Jam** gives you and your AI agent a shared whiteboard in VS Code. The agent draws a diagram, and you talk about it by pointing at parts of the picture — with short IDs like `[B3]` instead of long explanations.

Words alone are a slow way to explain code. "The class in the middle, the one that talks to the database…" — and if the agent guesses wrong, you start over. A picture in the middle makes the talk faster: the agent shows a diagram next to its words, and you can say "[B3], tell me more about this one."

![A board with element IDs in the side panel](images/board-panel.png)

---

<a id="en-toc"></a>
### 📑 Table of Contents

- [💡 Key Features](#en-key-features)
- [📦 Installation & Updates](#en-installation)
- [🚀 How to Use](#en-how-to-use)
- [⌨️ Commands](#en-commands)
- [🔧 Settings](#en-settings)
- [📋 Requirements](#en-requirements)
- [🔒 Data Storage & Privacy](#en-privacy)
- [🧭 Roadmap](#en-roadmap)
- [🛠️ Developer Documentation](#en-developer-docs)
- [📄 License](#en-license)

---

<a id="en-key-features"></a>
### 💡 Key Features

- **Six kinds of diagrams** — class, sequence, state, ER, flowchart, and architecture diagrams (for a whole-project overview), drawn with [Mermaid](https://mermaid.js.org/).
- **Many whiteboards** — keep an overview on one board and a closer look on another. The agent can update any board you name.
- **Short IDs on every element** — each class, step, or table gets an ID like `[B3]`: the board's letter plus a number. Use the ID in chat and the agent knows exactly which part you mean.
- **IDs stay put** — when the agent redraws a board, parts that stay keep their IDs, even if their label or connections change. Only genuinely new parts draw the next number from the extension, so IDs never collide.
- **Share the result** — copy a diagram as Mermaid or as Markdown, or open one board — or all of them together — as a Markdown file in a new tab, ready to finish as a document.
- **History per board** — each redraw keeps the previous version, so you can go back.
- **A bundled Skill** — one Skill teaches your agent how to draw and update boards. It works with GitHub Copilot and Kiro.
- **Local only** — boards live in a `.drawalong/` folder in your workspace, hidden from git. Nothing is sent anywhere.

---

<a id="en-installation"></a>
### 📦 Installation & Updates

Install from the Visual Studio Marketplace or Open VSX, or install the `.vsix` file from the GitHub release with **Extensions: Install from VSIX…**. Updates arrive through the marketplace as usual.

The bundled Skill lives in your personal folders: on first run the extension offers to install it, and **DrawAlong: Install Bundled Skill (Personal Folders)** runs the installation any time. Install once per machine, and it is available in every workspace. After an extension update, an installed Skill that you have not edited is refreshed automatically; an edited one is left alone and you will be asked.

---

<a id="en-how-to-use"></a>
### 🚀 How to Use

1. Open the DrawAlong panel in the secondary side bar (on the right).
2. Ask your agent in chat, for example: "Explain this code, and show me a class diagram." The agent uses the Skill and draws a board.
3. Read the diagram next to the agent's words. To ask about one part, use its ID: "[B3], tell me more about this one."
4. To share the result, use the copy buttons, or open the boards as Markdown and finish the document yourself.

You can rename or delete boards from the panel. The agent can create boards and update them, but it never deletes one — the boards are yours.

DrawAlong lives in the secondary side bar, so in editors where chat sits in the same place, the two take turns. If you want to see the diagram and the chat at the same time, move DrawAlong to the primary side bar or to the bottom panel (next to the terminal). Use the move button at the left end of the toolbar's right group, or run **DrawAlong: Move View Location**: a picker opens, so choose "DrawAlong: Whiteboards" first, then pick the destination. The workbench's own **View: Move View** opens the same picker.

---

<a id="en-commands"></a>
### ⌨️ Commands

- **DrawAlong: Open DrawAlong Panel** — show the whiteboard panel.
- **DrawAlong: Move View Location** — move the panel to another location (primary side bar, panel area, …).
- **DrawAlong: Install Bundled Skill (Personal Folders)** — install the Skill for Copilot and Kiro.
- **DrawAlong: Update Bundled Skill** — refresh the installed Skill from this extension.
- **DrawAlong: Remove Bundled Skill** — remove the installed Skill.

---

<a id="en-settings"></a>
### 🔧 Settings

There are no settings yet. Whether copied text includes element IDs is a switch in the panel; it starts off, so shared documents stay clean.

---

<a id="en-requirements"></a>
### 📋 Requirements

- VS Code 1.90 or later.
- An AI agent that can use Skills, such as GitHub Copilot or Kiro, for drawing boards.

---

<a id="en-privacy"></a>
### 🔒 Data Storage & Privacy

Boards are stored as files in the `.drawalong/` folder of your workspace. The folder carries its own `.gitignore`, so boards stay out of git. The extension makes no network requests and collects no data.

---

<a id="en-roadmap"></a>
### 🧭 Roadmap

- More diagram kinds, if they prove useful in daily use.
- Drawing on the board by hand, if pointing by ID turns out not to be enough.

---

<a id="en-developer-docs"></a>
### 🛠️ Developer Documentation

```bash
npm install
npm run build   # bundle the extension and the panel
npm test        # build and run the unit tests
npm run package # build a .vsix
```

Board files, the ID rules, and the Skill's file format are described in the Skill itself (`skills/drawalong-jam/SKILL.md`).

---

<a id="en-license"></a>
### 📄 License

MIT. See [LICENSE](LICENSE).

---

<a id="japanese"></a>
## 日本語

**DrawAlong-Jam** は、あなたと AI エージェントが一緒に使うホワイトボードを VS Code に用意します。エージェントが図を描き、あなたは `[B3]` のような短い ID で図の一部を指して話せます。長い説明は要りません。

言葉だけでコードを説明するのは、思ったより時間がかかります。「真ん中にある、データベースと話しているクラス……」と伝えて、相手が取り違えたら、また最初からです。間に図があると話は速くなります。エージェントは言葉と一緒に図を見せ、あなたは「[B3] をもう少し詳しく教えて」と聞けます。

![右サイドバーのパネルに表示された、要素ID付きのボード](images/board-panel.png)

---

<a id="ja-toc"></a>
### 📑 目次

- [💡 主な機能](#ja-key-features)
- [📦 インストールと更新](#ja-installation)
- [🚀 使い方](#ja-how-to-use)
- [⌨️ コマンド](#ja-commands)
- [🔧 設定](#ja-settings)
- [📋 動作環境](#ja-requirements)
- [🔒 データの保存とプライバシー](#ja-privacy)
- [🧭 今後の予定](#ja-roadmap)
- [🛠️ 開発者向け](#ja-developer-docs)
- [📄 ライセンス](#ja-license)

---

<a id="ja-key-features"></a>
### 💡 主な機能

- **図は6種類** — クラス図、シーケンス図、状態遷移図、ER 図、フローチャート、アーキテクチャ図（プロジェクト全体の俯瞰用）。[Mermaid](https://mermaid.js.org/) で描きます。
- **ボードは複数** — 全体図のボードと、詳しく見た部分のボードを分けられます。エージェントは、指定されたボードだけを更新します。
- **要素ごとに短い ID** — クラスや手順、テーブルごとに `[B3]` のような ID が付きます。ボードの文字と番号の組み合わせです。チャットで ID を使えば、どの部分か一言で伝わります。
- **ID は変わりません** — エージェントがボードを描き直しても、残った要素の ID はそのままです。ラベルや接続が変わっても壊れません。続き番号を払い出すのは本当に新しい要素だけなので、ID がぶつかることはありません。
- **結果を共有できます** — 図を Mermaid や Markdown としてコピーしたり、1つのボード、または全部のボードをまとめて Markdown としてタブで開いたりできます。文書の仕上げにつなげやすい形です。
- **ボードごとに履歴** — 描き直すたびに前の版が残るので、戻れます。
- **スキルを同梱** — エージェントにボードの描き方を教えるスキルが1つ入っています。GitHub Copilot と Kiro の両方で使えます。
- **ローカルだけで完結** — ボードはワークスペースの `.drawalong/` フォルダに保存され、git には入りません。外へ送信するものはありません。

---

<a id="ja-installation"></a>
### 📦 インストールと更新

Visual Studio Marketplace または Open VSX からインストールするか、GitHub リリースの `.vsix` ファイルを **Extensions: Install from VSIX…** で入れてください。更新は通常どおりマーケットプレイスから届きます。

同梱スキルは個人フォルダに入ります。初回起動時にインストールを提案し、**DrawAlong: 同梱スキルをインストール（個人フォルダ）** でもいつでも入れられます。1台に一度入れれば、どのワークスペースでも使えます。拡張を更新したとき、編集していないスキルは自動で新しくなります。編集したものはそのまま残し、確認を求めます。

---

<a id="ja-how-to-use"></a>
### 🚀 使い方

1. 右側のセカンダリサイドバーで DrawAlong パネルを開きます。
2. チャットでエージェントに頼みます。たとえば「このコードを説明して。クラス図も見せて」。エージェントはスキルを使ってボードを描きます。
3. エージェントの言葉と図を並べて読みます。一部について聞きたいときは ID を使います。「[B3] をもう少し詳しく教えて」。
4. 結果を共有したいときは、コピーボタンを使うか、ボードを Markdown として開いて文書に仕上げます。

ボードの名前変更と削除は、パネルからあなたが行えます。エージェントはボードを作ったり更新したりできますが、削除はしません。ボードはあなたのものです。

DrawAlong はセカンダリサイドバーに表示されるため、Chat が同じ場所にある環境では、図と Chat が交代で表示されます。Chat と並べて同時に見たい場合は、プライマリサイドバーや下部パネル（ターミナルと同じ位置）へ移してください。ツールバー右群の左端にある移動ボタンか、**DrawAlong: 表示場所を移動** コマンドを実行するとピッカーが開くので、まず「DrawAlong: ホワイトボード」を選び、次に移動先を指定してください。ワークベンチ標準の **View: Move View** でも同じピッカーが開きます。

---

<a id="ja-commands"></a>
### ⌨️ コマンド

- **DrawAlong: DrawAlong パネルを開く** — ホワイトボードのパネルを表示します。
- **DrawAlong: 表示場所を移動** — パネルを別の場所（プライマリサイドバー、パネル領域など）へ移します。
- **DrawAlong: 同梱スキルをインストール（個人フォルダ）** — Copilot と Kiro 用にスキルを入れます。
- **DrawAlong: 同梱スキルを更新** — 入っているスキルをこの拡張の内容に合わせます。
- **DrawAlong: 同梱スキルを削除** — 入っているスキルを取り除きます。

---

<a id="ja-settings"></a>
### 🔧 設定

設定項目はまだありません。コピーする文章に要素 ID を含めるかどうかは、パネルのスイッチで切り替えます。最初はオフなので、共有する文書はすっきりしたままです。

---

<a id="ja-requirements"></a>
### 📋 動作環境

- VS Code 1.90 以降。
- ボードを描くには、スキルを使える AI エージェント（GitHub Copilot や Kiro など）。

---

<a id="ja-privacy"></a>
### 🔒 データの保存とプライバシー

ボードは、ワークスペースの `.drawalong/` フォルダにファイルとして保存されます。フォルダの中に `.gitignore` があるので、ボードが git に入ることはありません。この拡張はネットワーク通信をせず、データを集めることもありません。

---

<a id="ja-roadmap"></a>
### 🧭 今後の予定

- 日常の使用で役に立つようなら、図の種類を増やします。
- ID で指すだけでは足りないようなら、手書きの書き込みを考えます。

---

<a id="ja-developer-docs"></a>
### 🛠️ 開発者向け

```bash
npm install
npm run build   # 拡張とパネルをバンドル
npm test        # ユニットテストをビルドして実行
npm run package # .vsix を作る
```

ボードファイルの形式、ID のルール、スキルのファイル形式は、スキル自体（`skills/drawalong-jam/SKILL.md`）に書いてあります。

---

<a id="ja-license"></a>
### 📄 ライセンス

MIT です。[LICENSE](LICENSE) を参照してください。
