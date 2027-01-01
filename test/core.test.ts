import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateElements,
  allBoardsMarkdown,
  boardMarkdown,
  Board,
  mermaidCopyText,
  MOVE_VIEW_COMMAND,
  nextBoardLetter,
  parseElementId,
  pushHistory,
  restoreHistory,
  validateRequest,
  validateRequestShape,
} from '../src/core';

test('board letters go A..Z, AA..ZZ, then back to A', () => {
  assert.equal(nextBoardLetter(null), 'A');
  assert.equal(nextBoardLetter('A'), 'B');
  assert.equal(nextBoardLetter('Y'), 'Z');
  assert.equal(nextBoardLetter('Z'), 'AA');
  assert.equal(nextBoardLetter('AZ'), 'BA');
  assert.equal(nextBoardLetter('ZZ'), 'A');
});

test('parseElementId', () => {
  assert.deepEqual(parseElementId('[B3]'), { letter: 'B', n: 3 });
  assert.deepEqual(parseElementId('[AA12]'), { letter: 'AA', n: 12 });
  assert.equal(parseElementId('B3'), null);
  assert.equal(parseElementId('[b3]'), null);
});

test('allocation keeps declared IDs and never reuses numbers', () => {
  const first = allocateElements(
    'B',
    1,
    [
      { nodeId: 'User', name: 'User' },
      { nodeId: 'Order', name: 'Order' },
    ],
    [],
  );
  assert.deepEqual(
    first.elements.map((e) => e.id),
    ['[B1]', '[B2]'],
  );
  assert.equal(first.nextNumber, 3);
  // Redraw: User stays, Order is gone, Payment is new.
  const second = allocateElements(
    'B',
    first.nextNumber,
    [
      { nodeId: 'User', name: 'User', keepId: '[B1]' },
      { nodeId: 'Payment', name: 'Payment' },
    ],
    first.elements,
  );
  assert.deepEqual(
    second.elements.map((e) => e.id),
    ['[B1]', '[B3]'],
  );
  assert.deepEqual(second.warnings, []);
});

test('redraw without keepId keeps IDs; only new nodes draw numbers', () => {
  // Board B already has [B1] User and [B3] Order ([B2] retired), so
  // the counter stands at 4. The redraw renames Order's label, moves
  // its connection to the new Payment node, and declares no keepId
  // at all: existing IDs must survive, and only Payment — the one
  // nodeId the board has never seen — draws the continuation number.
  const previous = [
    { id: '[B1]', nodeId: 'User', name: 'User' },
    { id: '[B3]', nodeId: 'Order', name: 'Order' },
  ];
  const alloc = allocateElements(
    'B',
    4,
    [
      { nodeId: 'User', name: 'User' },
      { nodeId: 'Order', name: '注文（改名）' },
      { nodeId: 'Payment', name: 'Payment' },
    ],
    previous,
  );
  assert.deepEqual(
    alloc.elements.map((e) => e.id),
    ['[B1]', '[B3]', '[B4]'],
  );
  assert.equal(alloc.nextNumber, 5);
  assert.deepEqual(alloc.warnings, []);
  // The changed connections validate against the same IDs.
  const warnings = validateRequest(
    {
      action: 'update',
      board: 'B',
      title: 't',
      description: '',
      diagramType: 'class',
      mermaid:
        'classDiagram\n  class User\n  class Order\n  class Payment\n  User --> Payment\n  Payment --> Order',
      elements: alloc.elements.map((e) => ({ nodeId: e.nodeId, name: e.name })),
    },
    null,
    alloc.elements,
  );
  assert.deepEqual(warnings, []);
});

test('a repeated nodeId inherits once; the copy draws a fresh number', () => {
  const alloc = allocateElements(
    'B',
    4,
    [
      { nodeId: 'Order', name: 'Order' },
      { nodeId: 'Order', name: 'Order again' },
    ],
    [{ id: '[B3]', nodeId: 'Order', name: 'Order' }],
  );
  assert.deepEqual(
    alloc.elements.map((e) => e.id),
    ['[B3]', '[B4]'],
  );
  assert.ok(alloc.warnings.some((w) => w.includes('duplicate nodeId')));
  // Even when the first copy took a different ID by keepId, the
  // second copy must not inherit the old ID for that nodeId.
  const second = allocateElements(
    'B',
    4,
    [
      { nodeId: 'Order', name: 'Order', keepId: '[B1]' },
      { nodeId: 'Order', name: 'Order again' },
    ],
    [
      { id: '[B1]', nodeId: 'Legacy', name: 'Legacy' },
      { id: '[B3]', nodeId: 'Order', name: 'Order' },
    ],
  );
  assert.deepEqual(
    second.elements.map((e) => e.id),
    ['[B1]', '[B4]'],
  );
});

test('explicit keepId wins over automatic inheritance, any order', () => {
  // [B1] Order is renamed to LegacyOrder (declared with keepId) and
  // a genuinely new Order reuses the old nodeId, listed first. The
  // new Order must not steal [B1] by automatic inheritance.
  const alloc = allocateElements(
    'B',
    2,
    [
      { nodeId: 'Order', name: 'New order' },
      { nodeId: 'LegacyOrder', name: 'Legacy order', keepId: '[B1]' },
    ],
    [{ id: '[B1]', nodeId: 'Order', name: 'Order' }],
  );
  assert.deepEqual(
    alloc.elements.map((e) => e.id),
    ['[B2]', '[B1]'],
  );
  assert.deepEqual(alloc.warnings, []);
});

test('allocation warns on foreign or duplicate keepId', () => {
  const alloc = allocateElements(
    'B',
    5,
    [
      { nodeId: 'X', name: 'X', keepId: '[C1]' },
      { nodeId: 'Y', name: 'Y', keepId: '[B2]' },
      { nodeId: 'Y', name: 'Y again', keepId: '[B2]' },
    ],
    [{ id: '[B2]', nodeId: 'Y', name: 'Y' }],
  );
  assert.ok(alloc.warnings.some((w) => w.includes('[C1]')));
  assert.ok(alloc.warnings.some((w) => w.includes('duplicate')));
  const ids = alloc.elements.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('validation catches header mismatch and missing nodes', () => {
  const warnings = validateRequest(
    {
      action: 'create',
      title: 't',
      description: '',
      diagramType: 'class',
      mermaid: 'sequenceDiagram\n  A->>B: hi',
      elements: [{ nodeId: 'Missing', name: 'Missing' }],
      correspondence: [{ from: '[A1]', to: '[A9]', kind: 'split' }],
    },
    null,
    [{ id: '[A1]', nodeId: 'Missing', name: 'Missing' }],
  );
  assert.ok(warnings.some((w) => w.includes('diagramType')));
  assert.ok(warnings.some((w) => w.includes('not found')));
  assert.ok(warnings.some((w) => w.includes('correspondence to')));
});

function sampleBoard(): Board {
  return {
    letter: 'B',
    title: 'Orders',
    description: 'How orders flow.',
    diagramType: 'class',
    mermaid: 'classDiagram\n  class User\n  class Order',
    elements: [
      { id: '[B1]', nodeId: 'User', name: 'User' },
      { id: '[B2]', nodeId: 'Order', name: 'Order' },
    ],
    nextNumber: 3,
    createdAt: '2026-12-08T00:00:00Z',
    updatedAt: '2026-12-08T00:00:00Z',
    history: [],
  };
}

test('copy text without IDs is a plain mermaid fence', () => {
  const text = mermaidCopyText(sampleBoard(), false);
  assert.equal(
    text,
    '```mermaid\nclassDiagram\n  class User\n  class Order\n```\n',
  );
  assert.ok(!text.includes('[B1]'));
});

test('copy text with IDs lists them as comments', () => {
  const text = mermaidCopyText(sampleBoard(), true);
  assert.ok(text.includes('%% [B1] User'));
  assert.ok(text.includes('%% [B2] Order'));
  // IDs also appear in the diagram labels themselves.
  assert.ok(text.includes('class User["[B1] User"]'));
  assert.ok(text.includes('class Order["[B2] Order"]'));
});

test('flowchart IDs go into node labels, not edges', () => {
  const board: Board = {
    ...sampleBoard(),
    diagramType: 'flowchart',
    mermaid:
      'flowchart TD\n  A[開始] --> B{条件?}\n  B -->|はい| C{{"ループ"}}',
    elements: [
      { id: '[B1]', nodeId: 'A', name: '開始' },
      { id: '[B2]', nodeId: 'B', name: '条件?' },
      { id: '[B3]', nodeId: 'C', name: 'ループ' },
    ],
  };
  const text = mermaidCopyText(board, true);
  assert.ok(text.includes('A["[B1] 開始"]'));
  assert.ok(text.includes('B{"[B2] 条件?"}'));
  assert.ok(text.includes('C{{"[B3] ループ"}}'));
});

test('board markdown with and without IDs', () => {
  const plain = boardMarkdown(sampleBoard(), false);
  assert.ok(plain.startsWith('# Orders\n'));
  assert.ok(plain.includes('How orders flow.'));
  assert.ok(!plain.includes('[B1]'));
  const withIds = boardMarkdown(sampleBoard(), true);
  assert.ok(withIds.includes('- [B1] User'));
});

test('all boards markdown keeps creation order', () => {
  const a = { ...sampleBoard(), letter: 'A', title: 'First' };
  const b = { ...sampleBoard(), title: 'Second' };
  const text = allBoardsMarkdown([a, b], false);
  assert.ok(text.indexOf('## First') < text.indexOf('## Second'));
});

test('history is capped and restore is undoable', () => {
  let board = sampleBoard();
  for (let i = 0; i < 15; i++) {
    board = { ...board, title: `v${i}`, history: pushHistory(board) };
  }
  assert.equal(board.history.length, 10);
  const restored = restoreHistory(board, 0);
  assert.ok(restored);
  assert.equal(restored.title, board.history[0].title);
  assert.equal(restored.history[0].title, board.title);
  assert.equal(restoreHistory(board, 99), null);
});

test('request shape validation rejects hostile input', () => {
  const good = {
    action: 'create',
    title: 'T',
    diagramType: 'flowchart',
    mermaid: 'flowchart TD\n A[x]',
    elements: [{ nodeId: 'A', name: 'x' }],
  };
  assert.equal(validateRequestShape(good), null);
  assert.ok(validateRequestShape(null));
  assert.ok(validateRequestShape({ ...good, title: 42 }));
  assert.ok(validateRequestShape({ ...good, title: 'x'.repeat(201) }));
  assert.ok(validateRequestShape({ ...good, diagramType: 'evil' }));
  assert.ok(validateRequestShape({ ...good, mermaid: 'x'.repeat(100001) }));
  assert.ok(
    validateRequestShape({
      ...good,
      elements: Array.from({ length: 501 }, () => ({ nodeId: 'A', name: 'x' })),
    }),
  );
  assert.ok(validateRequestShape({ ...good, elements: [{ nodeId: '', name: 'x' }] }));
});

test('shared markdown cannot break out of its fence or heading', () => {
  const board = {
    ...sampleBoard(),
    title: 'Title\n# Injected',
    mermaid: 'classDiagram\n```\n# Injected',
  };
  const text = boardMarkdown(board, true);
  assert.ok(text.startsWith('# Title # Injected\n'));
  assert.equal(text.match(/```/g)?.length, 2);
});

test('bundled mermaid is pinned to the verified version', () => {
  // Mermaid rendering (badge placement, layout) is version-sensitive, so
  // the dependency is pinned exactly. Bump it only after re-verifying all
  // six diagram kinds render (class, sequence, state, ER, flowchart,
  // architecture), then update this expectation.
  const pkg = JSON.parse(
    require('node:fs').readFileSync(
      require('node:path').join(__dirname, '..', 'package.json'),
      'utf8',
    ),
  );
  assert.equal(pkg.dependencies.mermaid, '12.4.1');
});

test('move view opens the general move picker directly', () => {
  // The view is alone in its container and has no title bar to drag,
  // so relocation goes through the workbench move picker. It must be
  // the general picker, not moveFocusedView: a webview view's focus
  // does not register as the focused view there, and the workbench
  // only reports that no view is focused (seen on Kiro with 1.1.8).
  assert.equal(MOVE_VIEW_COMMAND, 'workbench.action.moveView');
});

test('move view command and view identity are contributed', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const read = (name: string) =>
    JSON.parse(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'));
  const pkg = read('package.json');
  const command = pkg.contributes.commands.find(
    (c: { command: string }) => c.command === 'drawalong.moveView',
  );
  assert.ok(command, 'drawalong.moveView command is contributed');
  assert.equal(command.title, '%cmd.moveView%');
  for (const nls of ['package.nls.json', 'package.nls.ja.json']) {
    assert.ok(read(nls)['cmd.moveView'], `${nls} names the command`);
    // The Move View picker lists and searches the view name, so it
    // must contain DrawAlong or the view cannot be found there.
    assert.ok(
      read(nls)['view.boards'].includes('DrawAlong'),
      `${nls} view name is findable as DrawAlong`,
    );
  }
  // After a move, the view carries its own icon and contextual title
  // so it stays recognisable in the panel or primary side bar.
  const view = pkg.contributes.views.drawalong[0];
  assert.equal(view.icon, 'media/panel.svg');
  assert.equal(view.contextualTitle, 'DrawAlong');
});
