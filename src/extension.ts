import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('drawalong.openPanel', async () => {
      await vscode.commands.executeCommand('drawalong.boards.focus');
    }),
  );
}

export function deactivate(): void {}
