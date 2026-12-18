// Board files under <workspace>/.drawalong/.
//   ledger.json            last board letter + board index (creation order)
//   boards/<file>.json     one file per board, history included
//   requests/<name>.json   agent requests; answered with <name>.result.json
// The folder carries its own .gitignore ("*") so boards stay out of git;
// the workspace root .gitignore is never touched.

import * as vscode from 'vscode';
import {
  allocateElements,
  Board,
  BoardRequest,
  nextBoardLetter,
  pushHistory,
  validateRequest,
  validateRequestShape,
} from './core';

interface LedgerEntry {
  letter: string;
  file: string;
  createdAt: string;
}

interface Ledger {
  lastBoardLetter: string | null;
  boards: LedgerEntry[];
}

export interface LoadedBoard {
  board: Board;
  file: string;
}

export class BoardStore {
  constructor(private readonly root: vscode.Uri) {}

  static forWorkspace(): BoardStore | null {
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) return null;
    return new BoardStore(vscode.Uri.joinPath(folder.uri, '.drawalong'));
  }

  get dir(): vscode.Uri {
    return this.root;
  }

  private uri(...parts: string[]): vscode.Uri {
    return vscode.Uri.joinPath(this.root, ...parts);
  }

  async ensureLayout(): Promise<void> {
    await vscode.workspace.fs.createDirectory(this.uri('boards'));
    await vscode.workspace.fs.createDirectory(this.uri('requests'));
    try {
      await vscode.workspace.fs.stat(this.uri('.gitignore'));
    } catch {
      await vscode.workspace.fs.writeFile(
        this.uri('.gitignore'),
        Buffer.from('*\n', 'utf8'),
      );
    }
  }

  private async readJson<T>(uri: vscode.Uri): Promise<T | null> {
    try {
      const bytes = await vscode.workspace.fs.readFile(uri);
      return JSON.parse(Buffer.from(bytes).toString('utf8')) as T;
    } catch {
      return null;
    }
  }

  private async writeJson(uri: vscode.Uri, value: unknown): Promise<void> {
    await vscode.workspace.fs.writeFile(
      uri,
      Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8'),
    );
  }

  async readLedger(): Promise<Ledger> {
    return (
      (await this.readJson<Ledger>(this.uri('ledger.json'))) ?? {
        lastBoardLetter: null,
        boards: [],
      }
    );
  }

  async listBoards(): Promise<LoadedBoard[]> {
    const ledger = await this.readLedger();
    const out: LoadedBoard[] = [];
    for (const entry of ledger.boards) {
      // Ledger entries are files on disk; never let one point
      // outside boards/ (path traversal via a crafted ledger).
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(entry.file)) continue;
      const board = await this.readJson<Board>(this.uri('boards', entry.file));
      if (
        board &&
        typeof board.letter === 'string' &&
        typeof board.title === 'string' &&
        typeof board.mermaid === 'string' &&
        Array.isArray(board.elements) &&
        Array.isArray(board.history)
      ) {
        out.push({ board, file: entry.file });
      }
    }
    return out;
  }

  async saveBoard(loaded: LoadedBoard): Promise<void> {
    await this.ensureLayout();
    await this.writeJson(this.uri('boards', loaded.file), loaded.board);
  }

  async renameBoard(letter: string, title: string): Promise<boolean> {
    const loaded = (await this.listBoards()).find(
      (b) => b.board.letter === letter,
    );
    if (!loaded) return false;
    loaded.board.title = title;
    loaded.board.updatedAt = new Date().toISOString();
    await this.saveBoard(loaded);
    return true;
  }

  /** Deleting a board is the person's action only; there is no agent
   * request for it. The letter counter is not rewound. */
  async deleteBoard(letter: string): Promise<boolean> {
    const ledger = await this.readLedger();
    const entry = ledger.boards.find((b) => b.letter === letter);
    if (!entry) return false;
    ledger.boards = ledger.boards.filter((b) => b !== entry);
    await this.writeJson(this.uri('ledger.json'), ledger);
    try {
      await vscode.workspace.fs.delete(this.uri('boards', entry.file));
    } catch {
      // already gone
    }
    return true;
  }

  /** Process every pending agent request; returns how many ran.
   * The .drawalong folder is created lazily: only when a request is
   * actually waiting, so workspaces that never use DrawAlong stay
   * untouched. */
  async processRequests(): Promise<number> {
    let names: string[] = [];
    try {
      const entries = await vscode.workspace.fs.readDirectory(
        this.uri('requests'),
      );
      names = entries
        .filter(
          ([name, type]) =>
            type === vscode.FileType.File &&
            name.endsWith('.json') &&
            !name.endsWith('.result.json'),
        )
        .map(([name]) => name)
        .sort();
    } catch {
      return 0;
    }
    if (names.length === 0) return 0;
    await this.ensureLayout();
    for (const name of names) {
      await this.processOne(name);
    }
    return names.length;
  }

  private async processOne(name: string): Promise<void> {
    const reqUri = this.uri('requests', name);
    const resultUri = this.uri(
      'requests',
      name.replace(/\.json$/, '.result.json'),
    );
    const raw = await this.readJson<unknown>(reqUri);
    const shapeError = validateRequestShape(raw);
    const req = raw as BoardRequest;
    const finish = async (result: Record<string, unknown>) => {
      await this.writeJson(resultUri, result);
      try {
        await vscode.workspace.fs.delete(reqUri);
      } catch {
        // already gone
      }
    };
    if (shapeError) {
      await finish({ ok: false, error: shapeError });
      return;
    }
    const now = new Date().toISOString();
    const ledger = await this.readLedger();
    const boards = await this.listBoards();

    if (req.action === 'create') {
      const letter = nextBoardLetter(ledger.lastBoardLetter);
      const alloc = allocateElements(letter, 1, req.elements ?? [], []);
      const board: Board = {
        letter,
        title: req.title,
        description: req.description ?? '',
        diagramType: req.diagramType,
        mermaid: req.mermaid,
        elements: alloc.elements,
        nextNumber: alloc.nextNumber,
        createdAt: now,
        updatedAt: now,
        history: [],
      };
      const warnings = [
        ...alloc.warnings,
        ...validateRequest(req, null, alloc.elements),
      ];
      const file = `${letter}-${Date.now()}.json`;
      await this.writeJson(this.uri('boards', file), board);
      ledger.lastBoardLetter = letter;
      ledger.boards.push({ letter, file, createdAt: now });
      await this.writeJson(this.uri('ledger.json'), ledger);
      await finish({
        ok: true,
        board: letter,
        elements: alloc.elements,
        warnings,
      });
      return;
    }

    const loaded = boards.find((b) => b.board.letter === req.board);
    if (!loaded) {
      await finish({ ok: false, error: `board ${req.board} not found` });
      return;
    }
    const prev = loaded.board;
    const alloc = allocateElements(
      prev.letter,
      prev.nextNumber,
      req.elements ?? [],
      prev.elements,
    );
    const warnings = [
      ...alloc.warnings,
      ...validateRequest(req, prev, alloc.elements),
    ];
    const board: Board = {
      ...prev,
      title: req.title,
      description: req.description ?? '',
      diagramType: req.diagramType,
      mermaid: req.mermaid,
      elements: alloc.elements,
      nextNumber: alloc.nextNumber,
      updatedAt: now,
      history: pushHistory(prev),
    };
    await this.writeJson(this.uri('boards', loaded.file), board);
    await finish({
      ok: true,
      board: prev.letter,
      elements: alloc.elements,
      warnings,
    });
  }
}
