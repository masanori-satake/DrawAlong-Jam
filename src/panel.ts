import * as vscode from 'vscode';
import {
  allBoardsMarkdown,
  boardMarkdown,
  mermaidCopyText,
  restoreHistory,
} from './core';
import { BoardStore } from './store';

const ja = () => vscode.env.language.startsWith('ja');

interface PanelMessage {
  type: string;
  letter?: string;
  includeIds?: boolean;
  index?: number;
}

export class BoardsPanel implements vscode.WebviewViewProvider {
  private view: vscode.WebviewView | undefined;

  constructor(private readonly extensionUri: vscode.Uri) {}

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'dist')],
    };
    view.webview.html = this.html(view.webview);
    view.webview.onDidReceiveMessage((msg: PanelMessage) =>
      this.onMessage(msg),
    );
    view.onDidChangeVisibility(() => {
      if (view.visible) void this.refresh();
    });
    void this.refresh();
  }

  async refresh(): Promise<void> {
    if (!this.view) return;
    const store = BoardStore.forWorkspace();
    const boards = store ? await store.listBoards() : [];
    await this.view.webview.postMessage({
      type: 'state',
      ja: ja(),
      hasWorkspace: !!store,
      boards: boards.map(({ board }) => ({
        letter: board.letter,
        title: board.title,
        description: board.description,
        diagramType: board.diagramType,
        mermaid: board.mermaid,
        elements: board.elements,
        history: board.history.map((h) => ({
          title: h.title,
          updatedAt: h.updatedAt,
        })),
      })),
    });
  }

  private async onMessage(msg: PanelMessage): Promise<void> {
    if (msg.type === 'updateSkills') {
      await vscode.commands.executeCommand('drawalong.updateSkills');
      return;
    }
    if (msg.type === 'moveView') {
      await vscode.commands.executeCommand('drawalong.moveView');
      return;
    }
    const store = BoardStore.forWorkspace();
    if (!store) return;
    const boards = await store.listBoards();
    const loaded = boards.find((b) => b.board.letter === msg.letter);
    const includeIds = !!msg.includeIds;
    switch (msg.type) {
      case 'ready':
        await this.refresh();
        break;
      case 'copyMermaid':
        if (loaded) {
          await vscode.env.clipboard.writeText(
            mermaidCopyText(loaded.board, includeIds),
          );
          void vscode.window.showInformationMessage(
            ja() ? 'Mermaid をコピーしました。' : 'Copied the Mermaid source.',
          );
        }
        break;
      case 'copyMarkdown':
        if (loaded) {
          await vscode.env.clipboard.writeText(
            boardMarkdown(loaded.board, includeIds),
          );
          void vscode.window.showInformationMessage(
            ja() ? 'Markdown をコピーしました。' : 'Copied the Markdown.',
          );
        }
        break;
      case 'openMarkdown':
        if (loaded) {
          await this.openUntitled(boardMarkdown(loaded.board, includeIds));
        }
        break;
      case 'openAll':
        await this.openUntitled(
          allBoardsMarkdown(
            boards.map((b) => b.board),
            includeIds,
          ),
        );
        break;
      case 'rename': {
        if (!loaded) break;
        const title = await vscode.window.showInputBox({
          prompt: ja() ? 'ボードの名前' : 'Board name',
          value: loaded.board.title,
        });
        if (title !== undefined && title.trim()) {
          await store.renameBoard(loaded.board.letter, title.trim());
          await this.refresh();
        }
        break;
      }
      case 'delete': {
        if (!loaded) break;
        const del = ja() ? '削除する' : 'Delete';
        const pick = await vscode.window.showWarningMessage(
          ja()
            ? `ボード ${loaded.board.letter}「${loaded.board.title}」を削除しますか？`
            : `Delete board ${loaded.board.letter} "${loaded.board.title}"?`,
          { modal: true },
          del,
        );
        if (pick === del) {
          await store.deleteBoard(loaded.board.letter);
          await this.refresh();
        }
        break;
      }
      case 'restore': {
        if (!loaded || msg.index === undefined) break;
        const restored = restoreHistory(loaded.board, msg.index);
        if (restored) {
          restored.updatedAt = new Date().toISOString();
          await store.saveBoard({ board: restored, file: loaded.file });
          await this.refresh();
        }
        break;
      }
    }
  }

  private async openUntitled(content: string): Promise<void> {
    const doc = await vscode.workspace.openTextDocument({
      language: 'markdown',
      content,
    });
    await vscode.window.showTextDocument(doc, { preview: false });
  }

  private html(webview: vscode.Webview): string {
    const script = webview.asWebviewUri(
      vscode.Uri.joinPath(this.extensionUri, 'dist', 'webview.js'),
    );
    const nonce = Math.random().toString(36).slice(2);
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src data:;">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 8px; margin: 0; box-sizing: border-box; height: 100vh; }
  #app { display: flex; flex-direction: column; height: 100%; }
  .top { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .divider { height: 7px; margin: 2px 0; cursor: ns-resize; border-top: 1px solid var(--vscode-panel-border); flex: none; }
  .divider:hover { border-top-color: var(--vscode-focusBorder); }
  .listwrap { overflow: auto; flex: none; }
  .boards { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
  .boards .tab { display: inline-flex; align-items: center; border: 1px solid var(--vscode-button-border, transparent); background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border-radius: 4px; padding: 1px 2px; }
  .boards .tab.active { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
  .boards .tab button { border: none; background: transparent; color: inherit; cursor: pointer; padding: 2px 4px; }
  .boards .tab-icon { opacity: 0.75; }
  .boards .tab-icon:hover { opacity: 1; }
  .toolbar { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: center; margin: 8px 0; }
  .toolbar .tgroup { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; flex: 0 0 auto; max-width: 100%; }
  .toolbar .tgroup.right { margin-left: auto; justify-content: flex-end; }
  .toolbar button { border: 1px solid var(--vscode-button-border, transparent); background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border-radius: 4px; padding: 3px 8px; cursor: pointer; }
  .toolbar .icon-btn { display: inline-flex; gap: 4px; align-items: center; }
  .toolbar .icon-btn svg { flex: none; }
  .toolbar label { display: inline-flex; gap: 4px; align-items: center; }
  h2 { font-size: 1.1em; margin: 4px 0; }
  .desc { opacity: 0.85; white-space: pre-wrap; }
  .stage { overflow: auto; flex: 1; min-height: 80px; border: 1px solid var(--vscode-panel-border); border-radius: 6px; padding: 8px; background: var(--vscode-editor-background); cursor: grab; }
  .stage:active { cursor: grabbing; }
  .canvas { position: relative; display: inline-block; }
  .badge { position: absolute; transform: translate(-50%, -50%); background: #7A2E6D; color: #fff; border-radius: 8px; padding: 0 6px; font-size: 11px; line-height: 16px; pointer-events: none; white-space: nowrap; }
  .error { color: var(--vscode-errorForeground); white-space: pre-wrap; margin: 6px 0; }
  .elements { margin: 8px 0; padding-left: 0; list-style: none; }
  .elements li { margin: 2px 0; }
  .eid { background: #7A2E6D; color: #fff; border-radius: 8px; padding: 0 6px; font-size: 11px; margin-right: 6px; }
  select { background: var(--vscode-dropdown-background); color: var(--vscode-dropdown-foreground); border: 1px solid var(--vscode-dropdown-border); border-radius: 4px; padding: 2px; }
</style>
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
  }
}
