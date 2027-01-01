# Changelog

## [1.1.12] - 2027-01-01

### English

- IDs now survive a redraw even when the agent does not declare
  `keepId`: an element whose node name was already on the board
  keeps its ID, so renaming its label or rewiring its connections
  no longer breaks the ID. Only a genuinely new element draws the
  next number in sequence. `keepId` is still how the agent says
  "same element, new node name".

### 日本語

- エージェントが `keepId` を宣言しなくても、描き直しで ID が
  残るようになりました。ボードに既にあったノード名の要素は
  ID を引き継ぐので、ラベル変更や接続の付け替えで ID が
  壊れません。続き番号を払い出すのは本当に新しい要素だけ
  です。ノード名自体が変わっても同じ要素だという宣言には、
  これまでどおり `keepId` を使います。

## [1.1.11] - 2026-12-19

### English

- The `.drawalong` folder is now created lazily. Until now it was
  created in every workspace as soon as the extension activated,
  even if DrawAlong was never used there. It now appears only when
  the first request from an agent arrives (or a board is saved).
  The bundled Skill now says to create `.drawalong/requests/`
  first if it does not exist yet.

### 日本語

- `.drawalong` フォルダを遅延作成にしました。これまでは拡張の
  有効化時点で、DrawAlong を使っていないワークスペースにも
  フォルダが作られていました。これからは、エージェントからの
  最初の依頼が来た時点（またはボード保存時）にだけ作られます。
  同梱 Skill には、`.drawalong/requests/` が無ければ作って
  から書く旨を追記しました。

## [1.1.10] - 2026-12-16

### English

- Tidied the formatting of the numbered steps in the bundled Skill:
  the example request and result blocks are now indented under their
  steps, so the procedure reads as a single numbered list. No
  behaviour change; this also keeps the documentation lint
  (markdownlint) green after its update.

### 日本語

- 同梱 Skill の手順の書式を整えました。リクエストと結果の
  例のブロックを各手順の下にインデントし、手順全体が一つの
  番号付きリストとして読めるようにしました。動作の変更は
  ありません。あわせて、更新されたドキュメント lint
  （markdownlint）も通るようになります。

## [1.1.9] - 2026-12-11

### English

- Fixed the move command added in 1.1.8. It focused the view and
  then asked the workbench to move the focused view, but a webview
  view's focus does not register that way — on Kiro the workbench
  only reported that no view was focused, and nothing moved. The
  command (and the toolbar move button) now opens the general
  **View: Move View** picker directly: choose "DrawAlong:
  Whiteboards", then the destination, such as the primary side
  bar or the bottom panel, to see the diagram next to the chat.

### 日本語

- 1.1.8 で追加した移動コマンドを直しました。ビューに
  フォーカスしてからフォーカス中のビューの移動を
  ワークベンチに頼む形でしたが、webview ビューの
  フォーカスはその判定に乗りません。Kiro では
  「現在フォーカスされているビューはありません」と表示される
  だけで、移動できませんでした。コマンド（とツールバーの
  移動ボタン）は、標準の **View: Move View** ピッカーを
  直接開くようにしました。「DrawAlong: ホワイトボード」を
  選び、プライマリサイドバーや下部パネルなどの移動先を
  指定すると、Chat と並べて図を見られます。

## [1.1.8] - 2026-12-11

### English

- The panel can now be moved to another location. The view is
  alone in its container, so the workbench shows no view title bar
  to drag or right-click — in editors where chat shares the
  secondary side bar, the panel was stuck next to it. The new
  **DrawAlong: Move View Location** command (also a move symbol at
  the left end of the toolbar's right group, reachable with no
  boards yet) focuses the view and opens the workbench move
  picker, falling back to the general **View: Move View** picker
  where that is unavailable. The view now also declares its own
  icon and contextual title, so it stays recognisable after a
  move to the primary side bar or the panel area. The view name
  is now "DrawAlong: Whiteboards", because the Move View picker
  lists and searches view names — plain "Whiteboards" could not
  be found by searching for DrawAlong.

### 日本語

- パネルの表示場所を移せるようになりました。ビューがコンテナに
  1つだけのため、ワークベンチはドラッグや右クリックの起点に
  なるビューのタイトルバーを表示しません。チャットが
  セカンダリサイドバーを共有するエディタでは、パネルがその
  隣から動かせませんでした。新しい **DrawAlong: 表示場所を
  移動** コマンド（ツールバー右群の左端の移動シンボルからも
  実行でき、ボードがまだ無いときも押せます）は、ビューに
  フォーカスしてワークベンチの移動ピッカーを開きます。
  使えない環境では標準の **View: Move View** ピッカーに
  落ちます。ビュー自身のアイコンと文脈タイトルも明示した
  ので、プライマリサイドバーやパネル領域へ移した後も
  見分けがつきます。ビュー名も「DrawAlong: ホワイトボード」
  にしました。移動ピッカーはビュー名を表示・検索するため、
  「ホワイトボード」だけでは DrawAlong で検索して見つけられ
  ませんでした。

## [1.1.7] - 2026-12-10

### English

- The bundled Mermaid is now pinned to exactly 12.4.1 (it was already
  12.4.1; the range allowed silent minor updates). All six diagram
  kinds (class, sequence, state, ER, flowchart, architecture) were
  re-verified to render without hanging or breaking on this version,
  including the hang fixes for state, flowchart, ER and class
  diagrams. The new beta `layered` layout was compared and not
  adopted: for board-sized diagrams it renders at nearly the same
  size as the default layout. A test now guards the pin so a future
  Mermaid bump requires re-verification first.

### 日本語

- 同梱Mermaidを12.4.1に固定した（従来も12.4.1だったが、範囲指定のため
  マイナー更新が黙って入り得た）。6種類の図（クラス、シーケンス、
  状態遷移、ER、フローチャート、アーキテクチャ）すべてがこの版で
  固まらず崩れずに描画できることを再確認した。状態遷移・
  フローチャート・ER・クラス図の描画ハング修正を含む。新しいbetaの
  `layered`レイアウトは比較のうえ採用しなかった。ボード規模の図では
  既定レイアウトとほぼ同寸だった。今後のMermaid更新時に再確認を
  必須とするテストも追加した。

## [1.1.6] - 2026-12-09

### English

- Panel toolbar redesigned into two groups that never interleave
  when wrapping: output actions on the left (copy and open-as-
  Markdown, now symbol buttons; the open buttons are renamed to
  "(current board)" / "(all boards)" so the target is explicit,
  plus the Include IDs checkbox), view controls on the right
  (zoom and Fit). The skill-update button is now a package symbol
  at the left end of the right group, replacing the view title-bar
  button; it is also reachable when no boards exist yet. Symbol
  buttons keep their full label as tooltip and accessible name.

### 日本語

- パネルのツールバーを、折り返しても混ざらない左右2群に
  再設計しました。左群は外へ出す操作（コピーと Markdown を
  開くボタンはシンボル化し、開くボタンの対象は「(現在の
  ボード)」「(全ボード)」と明示。ID を含めるチェックボックスも
  左群）、右群は見え方の操作（ズームと全体表示）です。
  スキル更新は右群の左端にパッケージのシンボルとして置き、
  ビュータイトルバーのボタンは廃止しました。ボードがまだ
  無いときも押せます。シンボル化したボタンは元の全文を
  ツールチップと読み上げ名に残します。

## [1.1.5] - 2026-12-09

### English

- Added a screenshot of a board in the side panel to the README.

### 日本語

- 右サイドバーのパネルにボードを表示した画面のスクリーンショットをREADMEに追加しました。

## [1.1.4] - 2026-12-08

### English

- Series-consistency pass (part C). The extension icon is now 512×512 (regenerated from `media/icon.svg`, same design and margins), matching the rest of the series. The extension now declares that it supports untrusted workspaces: it runs no workspace code and reads no workspace settings, so it also works in Restricted Mode instead of being disabled there. The version-bump script now inserts new changelog entries in the series-standard form (`### English` followed by `### 日本語`), and that form is documented in `scripts/README.md`. No other behaviour changes.

### 日本語

- シリーズ不統一是正（C群）の一環。拡張機能アイコンを 512×512 にした（`media/icon.svg` から再生成、デザインと余白は同じ）。シリーズの他本とそろう。ワークスペースのコードを実行せず、ワークスペース設定も読まないため、制限モード（Restricted Mode）でも動作する旨を宣言した。これまでは制限モードで無効化されていた。版上げスクリプトが挿入する CHANGELOG の雛形をシリーズ標準形（`### English` → `### 日本語`）にし、その形式を `scripts/README.md` に明記した。その他の動作の変更はない。

## [1.1.3] - 2026-12-08

### English

- The "Update skill" button moved from inside the panel to the
  left end of the view title bar, matching the other Jam
  extensions.
- The extension description is now localized, so Japanese VS Code
  shows it in Japanese. Search keywords were added too.

### 日本語

- 「スキルを更新」ボタンをパネル内からビュータイトルバーの左端へ
  移しました。他のJam拡張と同じ位置です。
- 拡張機能の説明文を日本語化しました。日本語のVS Codeでは
  日本語で表示されます。検索用キーワードも追加しました。

## [1.1.2] - 2026-12-08

### English

- The panel now has an "Update skill" button, like the other Jam
  extensions. It also shows when there are no boards yet.

### 日本語

- パネルに「スキルを更新」ボタンを追加しました。他のJam拡張と
  同じ形です。ボードがまだ無いときにも表示されます。

## [1.1.1] - 2026-12-08

### English

- Hardening before publication: request files are shape-checked
  (types and size caps) and rejected when malformed instead of
  being saved; ledger entries cannot point outside the boards
  folder; shared Markdown cannot break out of its code fence or
  heading through a crafted title or diagram.

### 日本語

- 公開前の堅牢化です。リクエストファイルの形（型とサイズ上限）を
  検査し、不正なものは保存せずに拒否します。台帳の項目がボード
  フォルダの外を指すことはできません。共有Markdownも、細工した
  タイトルや図でコードフェンスや見出しを抜け出せません。

## [1.1.0] - 2026-12-08

### English

- New diagram kind: architecture (`architecture-beta`), for a
  whole-project overview — groups for the big parts, services
  inside them. Six kinds in total. IDs go into service labels
  when sharing with IDs.

### 日本語

- 図の種類にアーキテクチャ図（`architecture-beta`）を追加しました。
  プロジェクト全体の俯瞰用で、大きなまとまりをグループ、中の部品を
  サービスとして描きます。これで6種類です。IDを含めて共有すると、
  サービスのラベルにIDが入ります。

## [1.0.8] - 2026-12-08

### English

- Fit now fits the whole diagram in both directions, not only the
  width. A tall flowchart no longer looks the same as 100%.

### 日本語

- 「全体表示」が横だけでなく縦も含めて全体が見えるよう直しました。
  縦長の図で「100%」と同じ見え方になることはありません。

## [1.0.7] - 2026-12-08

### English

- The panel is split into the diagram area and the element ID list,
  each scrolling on its own. Drag the divider between them to
  change the split.

### 日本語

- パネルを、図の領域とID列挙の領域に分け、それぞれ独立に
  スクロールするようにしました。境目をドラッグすると高さの
  配分を変えられます。

## [1.0.6] - 2026-12-08

### English

- With "Include IDs" on, IDs now appear inside the diagram labels
  themselves (flowchart, class, sequence, state), not only as
  comment lines and the list below. ER entities keep the list.
- Button labels shortened: Copy (Mermaid) / Copy (Markdown) /
  Open Markdown (single) / Open Markdown (all).

### 日本語

- 「IDを含める」を入れると、図の中のラベル自体にIDが入るよう
  なりました（フローチャート・クラス図・シーケンス図・状態遷移図）。
  コメント行と下の列挙だけではなくなります。ER図は列挙のままです。
- ボタンのラベルを短くしました: コピー(Mermaid)／コピー(Markdown)／
  Markdownを開く(単一)／Markdownを開く(統合)。
- 日本語の表現を「板」から「ボード」に統一しました。

## [1.0.5] - 2026-12-08

### English

- Rename (✎) and delete (×) now sit on each board tab itself, so it
  is clear which board they act on. The separate Rename/Delete
  buttons under the diagram are gone. Deleting still asks first.

### 日本語

- 名前変更（✎）と削除（×）を板のタブ自体に付けました。どの板に
  効くのかが一目で分かります。図の下にあった「名前変更」「削除」
  ボタンは無くしました。削除のときは今までどおり確認が出ます。

## [1.0.4] - 2026-12-08

### English

- The bundled Skill now tells the agent to use flowchart node shapes
  (rhombus for decisions, hexagon for loop preparation, stadium for
  start/end and exception exits, double border for subroutine calls)
  instead of drawing every step as a rectangle.

### 日本語

- 同梱スキルに、フローチャートの図形の使い分けを明記しました。
  判断はひし形、ループの準備は六角形、開始・終了と例外の出口は
  角丸、サブルーチン呼び出しは二重枠です。全部を四角形で描かない
  ようエージェントに指示します。

## [1.0.3] - 2026-12-08

### English

- Zooming no longer redraws the whole panel or re-renders the
  diagram; only the SVG size and badge positions change, so there
  is no flicker.

### 日本語

- 拡大・縮小でパネル全体を再描画しないよう直しました。図の大きさと
  バッジの位置だけが変わるので、チラつきません。

## [1.0.2] - 2026-12-08

### English

- ID badges now sit on the element itself. Edge paths carry both
  endpoint ids and come first in the SVG, so badges were landing on
  the incoming arrow instead of the called element.

### 日本語

- IDバッジが要素そのものに付くよう直しました。矢印の線にも両端の
  IDが含まれ、SVG内では線が先に現れるため、バッジが呼び出された
  側ではなく矢印に付いていました。

## [1.0.1] - 2026-12-08

### English

- Large diagrams now draw at natural size in a scrolling stage
  instead of shrinking to fit the panel. Drag to pan, Ctrl+wheel or
  the −/＋ buttons to zoom, 100% for natural size, Fit for the whole
  board.

### 日本語

- 大きな図がパネル幅に縮んで読めなくなる問題を直しました。図は
  等倍で描かれ、枠の中でスクロールできます。ドラッグで移動、
  Ctrl＋ホイールや −/＋ ボタンで拡大・縮小、100% で等倍、
  「全体表示」で板全体に合わせます。

## [1.0.0] - 2026-12-08

### English

- First release. Whiteboards in the secondary side bar, drawn by your
  AI agent through the bundled Skill (Copilot and Kiro).
- Five diagram kinds: class, sequence, state, ER, and flowchart
  (Mermaid).
- Every element gets a short ID like `[B3]`. IDs stay the same across
  redraws, and new numbers come from the extension, so they never
  collide.
- Copy a board as Mermaid or Markdown, open one board or all boards
  as Markdown in a new tab. Including element IDs is a panel switch,
  off by default.
- Each board keeps its history; restore an earlier version from the
  panel. Rename and delete are yours; the agent never deletes a board.

### 日本語

- 初回リリース。セカンダリサイドバーのホワイトボードに、同梱スキル
  経由で AI エージェントが図を描きます（Copilot と Kiro 対応）。
- 図は5種類: クラス図、シーケンス図、状態遷移図、ER 図、
  フローチャート（Mermaid）。
- 要素ごとに `[B3]` のような短い ID が付きます。描き直しても ID は
  変わらず、新しい番号は拡張が払い出すので、ぶつかることは
  ありません。
- 板を Mermaid や Markdown としてコピーしたり、1枚または全部を
  Markdown としてタブで開いたりできます。ID を含めるかどうかは
  パネルのスイッチで、最初はオフです。
- 板ごとに履歴が残り、前の版に戻れます。名前変更と削除はあなたの
  操作で、エージェントが板を削除することはありません。
