import * as vscode from 'vscode';
import { MOVE_VIEW_FALLBACK, MOVE_VIEW_SEQUENCE } from './core';
import { BoardsPanel } from './panel';
import { ensureSkill, installOrUpdateSkill, removeSkill } from './skills';
import { BoardStore } from './store';

export function activate(context: vscode.ExtensionContext): void {
  const panel = new BoardsPanel(context.extensionUri);
  const version = String(context.extension.packageJSON.version ?? '');

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('drawalong.boards', panel, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('drawalong.openPanel', async () => {
      await vscode.commands.executeCommand('drawalong.boards.focus');
    }),
    vscode.commands.registerCommand('drawalong.moveView', async () => {
      try {
        for (const command of MOVE_VIEW_SEQUENCE) {
          await vscode.commands.executeCommand(command);
        }
      } catch {
        await vscode.commands.executeCommand(MOVE_VIEW_FALLBACK);
      }
    }),
    vscode.commands.registerCommand('drawalong.installSkills', () =>
      installOrUpdateSkill(context.extensionUri, version, false),
    ),
    vscode.commands.registerCommand('drawalong.updateSkills', () =>
      installOrUpdateSkill(context.extensionUri, version, false),
    ),
    vscode.commands.registerCommand('drawalong.removeSkills', () =>
      removeSkill(),
    ),
  );

  // Agent requests arrive as files under .drawalong/requests/. Process
  // any that are already waiting, then watch for new ones. Board files
  // changing (including our own writes) refresh the panel.
  const processAndRefresh = async () => {
    const store = BoardStore.forWorkspace();
    if (!store) return;
    await store.processRequests();
    await panel.refresh();
  };
  void processAndRefresh();

  const watcher = vscode.workspace.createFileSystemWatcher(
    '**/.drawalong/**/*.json',
  );
  watcher.onDidCreate(() => void processAndRefresh());
  watcher.onDidChange(() => void panel.refresh());
  watcher.onDidDelete(() => void panel.refresh());
  context.subscriptions.push(watcher);

  void ensureSkill(context);
}

export function deactivate(): void {}
