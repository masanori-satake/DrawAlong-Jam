// Pure board logic: ID allocation, validation, sharing text, history.
// No vscode imports here so everything is unit-testable.

export type DiagramType =
  | 'class'
  | 'sequence'
  | 'state'
  | 'er'
  | 'flowchart'
  | 'architecture';

export const DIAGRAM_HEADERS: Record<DiagramType, string[]> = {
  class: ['classDiagram'],
  sequence: ['sequenceDiagram'],
  state: ['stateDiagram-v2', 'stateDiagram'],
  er: ['erDiagram'],
  flowchart: ['flowchart', 'graph'],
  architecture: ['architecture-beta'],
};

export interface BoardElement {
  id: string; // e.g. "[B3]"
  nodeId: string; // Mermaid node / participant / entity name
  name: string; // human-readable name
}

export interface BoardSnapshot {
  title: string;
  description: string;
  diagramType: DiagramType;
  mermaid: string;
  elements: BoardElement[];
  updatedAt: string;
}

export interface Board extends BoardSnapshot {
  letter: string;
  nextNumber: number;
  createdAt: string;
  history: BoardSnapshot[];
}

export interface RequestElement {
  nodeId: string;
  name: string;
  keepId?: string;
}

export interface Correspondence {
  from: string;
  to: string;
  kind: 'same' | 'split' | 'merge' | 'rename';
}

export interface BoardRequest {
  action: 'create' | 'update';
  board?: string; // board letter, required for update
  title: string;
  description: string;
  diagramType: DiagramType;
  mermaid: string;
  elements: RequestElement[];
  correspondence?: Correspondence[];
}

export const HISTORY_LIMIT = 10;

/** Next board letter: A..Z, AA..ZZ, then back to A. Only the last
 * assigned letter is remembered, by design. */
export function nextBoardLetter(last: string | null): string {
  if (!last) return 'A';
  if (last.length === 1) {
    return last === 'Z' ? 'AA' : String.fromCharCode(last.charCodeAt(0) + 1);
  }
  const [a, b] = [last[0], last[1]];
  if (b !== 'Z') return a + String.fromCharCode(b.charCodeAt(0) + 1);
  if (a !== 'Z') return String.fromCharCode(a.charCodeAt(0) + 1) + 'A';
  return 'A';
}

export function elementId(letter: string, n: number): string {
  return `[${letter}${n}]`;
}

const ID_RE = /^\[([A-Z]{1,2})(\d+)\]$/;

export function parseElementId(
  id: string,
): { letter: string; n: number } | null {
  const m = ID_RE.exec(id);
  return m ? { letter: m[1], n: Number(m[2]) } : null;
}

export interface Allocation {
  elements: BoardElement[];
  nextNumber: number;
  warnings: string[];
}

/** Assign IDs to requested elements. Elements with keepId keep it (the
 * agent declares which old element each one is); the rest draw fresh
 * numbers from the board counter, which only ever grows, so retired
 * numbers are never reused on that board. */
export function allocateElements(
  letter: string,
  startNumber: number,
  requested: RequestElement[],
  previous: BoardElement[],
): Allocation {
  const warnings: string[] = [];
  const prevIds = new Set(previous.map((e) => e.id));
  const seenNode = new Set<string>();
  const seenId = new Set<string>();
  let next = startNumber;
  const elements: BoardElement[] = [];
  for (const r of requested) {
    if (seenNode.has(r.nodeId)) {
      warnings.push(`duplicate nodeId: ${r.nodeId}`);
    }
    seenNode.add(r.nodeId);
    let id: string;
    if (r.keepId) {
      const parsed = parseElementId(r.keepId);
      if (!parsed || parsed.letter !== letter) {
        warnings.push(`keepId ${r.keepId} does not belong to board ${letter}`);
        id = elementId(letter, next++);
      } else if (previous.length > 0 && !prevIds.has(r.keepId)) {
        warnings.push(`keepId ${r.keepId} was not on the previous board`);
        id = r.keepId;
        next = Math.max(next, parsed.n + 1);
      } else {
        id = r.keepId;
        next = Math.max(next, parsed.n + 1);
      }
    } else {
      id = elementId(letter, next++);
    }
    if (seenId.has(id)) {
      warnings.push(`duplicate element id: ${id}`);
      id = elementId(letter, next++);
    }
    seenId.add(id);
    elements.push({ id, nodeId: r.nodeId, name: r.name });
  }
  return { elements, nextNumber: next, warnings };
}

/** Check the request against the diagram text and the previous board. */
export function validateRequest(
  req: BoardRequest,
  previous: Board | null,
  allocated: BoardElement[],
): string[] {
  const warnings: string[] = [];
  const firstLine =
    req.mermaid
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith('%%')) ?? '';
  const headers = DIAGRAM_HEADERS[req.diagramType] ?? [];
  if (!headers.some((h) => firstLine.startsWith(h))) {
    warnings.push(
      `diagramType is ${req.diagramType} but the Mermaid source starts with "${firstLine}"`,
    );
  }
  for (const e of allocated) {
    if (!req.mermaid.includes(e.nodeId)) {
      warnings.push(`element ${e.id} nodeId "${e.nodeId}" not found in the Mermaid source`);
    }
  }
  const newIds = new Set(allocated.map((e) => e.id));
  const oldIds = new Set((previous?.elements ?? []).map((e) => e.id));
  for (const c of req.correspondence ?? []) {
    if (previous && !oldIds.has(c.from)) {
      warnings.push(`correspondence from ${c.from}: not on the previous board`);
    }
    if (!newIds.has(c.to)) {
      warnings.push(`correspondence to ${c.to}: not on the new board`);
    }
  }
  return warnings;
}

export function snapshotOf(board: Board): BoardSnapshot {
  return {
    title: board.title,
    description: board.description,
    diagramType: board.diagramType,
    mermaid: board.mermaid,
    elements: board.elements,
    updatedAt: board.updatedAt,
  };
}

/** Push the current state into history (newest first, capped). */
export function pushHistory(board: Board): BoardSnapshot[] {
  return [snapshotOf(board), ...board.history].slice(0, HISTORY_LIMIT);
}

/** Restore a history entry; the current state takes its place in
 * history so restoring is itself undoable. */
export function restoreHistory(board: Board, index: number): Board | null {
  const target = board.history[index];
  if (!target) return null;
  const rest = board.history.filter((_, i) => i !== index);
  return {
    ...board,
    ...target,
    history: [snapshotOf(board), ...rest].slice(0, HISTORY_LIMIT),
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Put each element ID into its diagram label, so the shared diagram
 * shows IDs the way the panel badges do. Comment lines alone are
 * invisible in the rendered diagram. ER entities keep their name as
 * the label, so they rely on the comment lines and the ID list. */
function injectIdsIntoLabels(board: BoardSnapshot): string {
  let src = board.mermaid.trimEnd();
  for (const e of board.elements) {
    const node = escapeRegExp(e.nodeId);
    const tag = `${e.id} `;
    if (board.diagramType === 'flowchart') {
      // Node definition: id immediately followed by a shape opener.
      // Plain id mentions in edges do not match. The label is quoted
      // on rewrite, because an unquoted [B1] would read as a shape.
      const shapes: [string, string][] = [
        ['[[', ']]'],
        ['{{', '}}'],
        ['([', '])'],
        ['[(', ')]'],
        ['[/', '/]'],
        ['[\\', '\\]'],
        ['[', ']'],
        ['{', '}'],
        ['(', ')'],
        ['>', ']'],
      ];
      for (const [open, close] of shapes) {
        const re = new RegExp(
          `(^|[^\\w-])(${node})${escapeRegExp(open)}("?)([^\\n]*?)\\3${escapeRegExp(close)}`,
          'm',
        );
        if (re.test(src)) {
          src = src.replace(
            re,
            (_m, pre, idPart, _q, label) =>
              `${pre}${idPart}${open}"${tag}${label}"${close}`,
          );
          break;
        }
      }
    } else if (board.diagramType === 'architecture') {
      const re = new RegExp(
        `((?:service|group|junction)\\s+${node}\\([^)]*\\)\\[)`,
        'm',
      );
      src = src.replace(re, `$1${tag}`);
    } else if (board.diagramType === 'class') {
      const labelled = new RegExp(
        `(class\\s+${node}\\s*\\[")`,
        'm',
      );
      if (labelled.test(src)) {
        src = src.replace(labelled, `$1${tag}`);
      } else {
        src = src.replace(
          new RegExp(`(class\\s+${node})(\\s*\\{|\\s*$)`, 'm'),
          `$1["${tag}${e.nodeId}"]$2`,
        );
      }
    } else if (board.diagramType === 'sequence') {
      const withAs = new RegExp(
        `((?:participant|actor)\\s+${node}\\s+as\\s+)`,
        'm',
      );
      if (withAs.test(src)) {
        src = src.replace(withAs, `$1${tag}`);
      } else {
        src = src.replace(
          new RegExp(`((?:participant|actor)\\s+${node})(\\s*$)`, 'm'),
          `$1 as ${tag}${e.name}$2`,
        );
      }
    } else if (board.diagramType === 'state') {
      const stateAs = new RegExp(`(state\\s+")([^"]*)("\\s+as\\s+${node}\\b)`, 'm');
      const described = new RegExp(`(^\\s*${node}\\s*:\\s*)`, 'm');
      if (stateAs.test(src)) {
        src = src.replace(stateAs, `$1${tag}$2$3`);
      } else if (described.test(src)) {
        src = src.replace(described, `$1${tag}`);
      } else {
        src += `\n    ${e.nodeId}: ${tag}${e.name}`;
      }
    }
  }
  return src;
}

function mermaidWithIds(board: BoardSnapshot): string {
  const lines = board.elements.map((e) => `%% ${e.id} ${e.name}`);
  return [...lines, injectIdsIntoLabels(board)].join('\n');
}

/** Mermaid source wrapped in a fenced code block, for pasting into
 * GitHub, Qiita, Notion, and the like. */
export function mermaidCopyText(
  board: BoardSnapshot,
  includeIds: boolean,
): string {
  const src = includeIds ? mermaidWithIds(board) : board.mermaid.trimEnd();
  return '```mermaid\n' + src + '\n```\n';
}

/** One board as Markdown: title, description, diagram, and (only when
 * asked) the element ID list. */
export function boardMarkdown(
  board: BoardSnapshot,
  includeIds: boolean,
  headingLevel = 1,
): string {
  const h = '#'.repeat(headingLevel);
  const parts = [`${h} ${board.title}`];
  if (board.description.trim()) parts.push(board.description.trim());
  parts.push(mermaidCopyText(board, includeIds).trimEnd());
  if (includeIds && board.elements.length > 0) {
    const rows = board.elements.map((e) => `- ${e.id} ${e.name}`);
    parts.push(rows.join('\n'));
  }
  return parts.join('\n\n') + '\n';
}

/** All boards in one Markdown document, in creation order. */
export function allBoardsMarkdown(
  boards: BoardSnapshot[],
  includeIds: boolean,
): string {
  return boards.map((b) => boardMarkdown(b, includeIds, 2)).join('\n');
}
