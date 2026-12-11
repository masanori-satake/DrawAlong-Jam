import mermaid from 'mermaid';

declare function acquireVsCodeApi(): { postMessage(msg: unknown): void };
const vscode = acquireVsCodeApi();

interface ElementInfo {
  id: string;
  nodeId: string;
  name: string;
}
interface BoardInfo {
  letter: string;
  title: string;
  description: string;
  diagramType: string;
  mermaid: string;
  elements: ElementInfo[];
  history: { title: string; updatedAt: string }[];
}

let boards: BoardInfo[] = [];
let selected: string | null = null;
let includeIds = false;
let zoom = 1;
let ja = false;
let lastGoodSvg = '';
let renderSeq = 0;
let currentBoard: BoardInfo | null = null;
let currentCanvas: HTMLElement | null = null;
let currentStage: HTMLElement | null = null;
let listHeight = 180;

/** Zoom without redrawing the panel or re-rendering Mermaid:
 * only the SVG size and badge positions change. */
function applyZoom(): void {
  if (!currentBoard || !currentCanvas) return;
  sizeSvg(currentCanvas);
  currentCanvas.querySelectorAll('.badge').forEach((b) => b.remove());
  placeBadges(currentBoard, currentCanvas);
}

const t = (en: string, jaText: string) => (ja ? jaText : en);

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', label);
  b.addEventListener('click', onClick);
  return b;
}

/** Inline glyphs (currentColor, no external assets). */
const ICONS = {
  copy: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3.5v5A1.5 1.5 0 0 0 4 10h1.5"/></svg>',
  newFile:
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M3.5 1.5h6L13 5v9.5h-9.5z"/><path d="M9.5 1.5V5H13"/><path d="M8 7v5M5.5 9.5h5"/></svg>',
  package:
    '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M8 1.5 14 4.5v7L8 14.5 2 11.5v-7z"/><path d="M2 4.5 8 7.5l6-3M8 7.5v7"/></svg>',
  move: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M8 1.5v13M1.5 8h13M8 1.5 5.5 4M8 1.5 10.5 4M8 14.5 5.5 12M8 14.5 10.5 12M1.5 8 4 5.5M1.5 8 4 10.5M14.5 8 12 5.5M14.5 8 12 10.5"/></svg>',
};

/** Move-location button. The view has no title bar to drag (it is
 * alone in its container), so this is the in-panel way to relocate
 * it. Sits at the left end of the right group: used rarely, so
 * farthest from the editor side. */
function moveButton(): HTMLButtonElement {
  return iconButton(
    ICONS.move,
    '',
    t('Move view location', '表示場所を移動'),
    () => vscode.postMessage({ type: 'moveView' }),
  );
}

/** Symbol button, optionally with a text suffix. The full label stays
 * as tooltip and accessible name. */
function iconButton(
  icon: string,
  suffix: string,
  fullLabel: string,
  onClick: () => void,
): HTMLButtonElement {
  const b = el('button');
  b.className = 'icon-btn';
  b.innerHTML = icon;
  if (suffix) b.appendChild(el('span', suffix));
  b.title = fullLabel;
  b.setAttribute('aria-label', fullLabel);
  b.addEventListener('click', onClick);
  return b;
}

async function renderDiagram(
  board: BoardInfo,
  canvas: HTMLElement,
  errorBox: HTMLElement,
): Promise<void> {
  const seq = ++renderSeq;
  const dark = document.body.classList.contains('vscode-dark');
  mermaid.initialize({
    startOnLoad: false,
    theme: dark ? 'dark' : 'default',
    securityLevel: 'strict',
  });
  try {
    const { svg } = await mermaid.render(
      `drawalong-${board.letter}-${seq}`,
      board.mermaid,
    );
    if (seq !== renderSeq) return;
    lastGoodSvg = svg;
    canvas.innerHTML = svg;
    errorBox.textContent = '';
    sizeSvg(canvas);
    placeBadges(board, canvas);
  } catch (err) {
    if (seq !== renderSeq) return;
    // Keep the previous board on screen; only show the error.
    if (lastGoodSvg && !canvas.querySelector('svg')) {
      canvas.innerHTML = lastGoodSvg;
    }
    errorBox.textContent =
      t('Could not draw this diagram: ', '図を描けませんでした: ') +
      String(err instanceof Error ? err.message : err);
  }
}

/** Size the SVG at its natural size times zoom, so the stage scrolls
 * instead of shrinking a large diagram to unreadable. Mermaid sets
 * max-width:100%, which we override. */
function sizeSvg(canvas: HTMLElement): void {
  const svg = canvas.querySelector('svg');
  if (!svg) return;
  const vb = svg.viewBox.baseVal;
  const w = vb && vb.width > 0 ? vb.width : svg.getBoundingClientRect().width;
  const h =
    vb && vb.height > 0 ? vb.height : svg.getBoundingClientRect().height;
  svg.style.maxWidth = 'none';
  svg.style.width = `${w * zoom}px`;
  svg.style.height = `${h * zoom}px`;
  svg.dataset.naturalWidth = String(w);
  svg.dataset.naturalHeight = String(h);
}

/** Overlay ID badges on SVG elements whose ids mention the nodeId.
 * Mermaid's id scheme differs per diagram kind, so this is best-effort;
 * the element list below the diagram always carries every ID. */
function placeBadges(board: BoardInfo, canvas: HTMLElement): void {
  const svg = canvas.querySelector('svg');
  if (!svg) return;
  const canvasRect = canvas.getBoundingClientRect();
  for (const element of board.elements) {
    // Edge paths also carry both endpoint ids (L_N13_N14_0) and come
    // before nodes in the DOM, so match node groups first and never
    // badge an edge.
    const id = CSS.escape(element.nodeId);
    const selectors = [
      `g.node[id*="-${id}-"]`,
      `g.node[id$="-${id}"]`,
      `g[id*="-${id}-"]`,
      `[id="${id}"]`,
    ];
    let target: SVGGraphicsElement | null = null;
    for (const selector of selectors) {
      for (const c of svg.querySelectorAll<SVGGraphicsElement>(selector)) {
        if (c.getBoundingClientRect().width > 0) {
          target = c;
          break;
        }
      }
      if (target) break;
    }
    if (!target) continue;
    const r = target.getBoundingClientRect();
    const badge = el('span', element.id);
    badge.className = 'badge';
    badge.style.left = `${r.left + r.width / 2 - canvasRect.left}px`;
    badge.style.top = `${r.top - canvasRect.top}px`;
    canvas.appendChild(badge);
  }
}

function draw(): void {
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = '';
  if (boards.length === 0) {
    app.appendChild(
      el(
        'p',
        t(
          'No boards yet. Ask your agent to draw one, for example: "Explain this code, and show me a class diagram."',
          'まだボードがありません。エージェントに図を頼んでみてください。たとえば「このコードを説明して。クラス図も見せて」。',
        ),
      ),
    );
    const toolbar = el('div');
    toolbar.className = 'toolbar';
    const rightGroup = el('div');
    rightGroup.className = 'tgroup right';
    rightGroup.appendChild(moveButton());
    rightGroup.appendChild(
      iconButton(ICONS.package, '', t('Update skill', 'スキルを更新'), () =>
        vscode.postMessage({ type: 'updateSkills' }),
      ),
    );
    toolbar.appendChild(rightGroup);
    app.appendChild(toolbar);
    return;
  }
  if (!selected || !boards.some((b) => b.letter === selected)) {
    selected = boards[boards.length - 1].letter;
  }
  const board = boards.find((b) => b.letter === selected) as BoardInfo;

  const top = el('div');
  top.className = 'top';
  app.appendChild(top);

  const list = el('div');
  list.className = 'boards';
  for (const b of boards) {
    const tab = el('span');
    tab.className = 'tab' + (b.letter === selected ? ' active' : '');
    const rename = button('✎', () =>
      vscode.postMessage({ type: 'rename', letter: b.letter }),
    );
    rename.className = 'tab-icon';
    rename.title = t(`Rename board ${b.letter}`, `ボード ${b.letter} の名前変更`);
    const btn = button(`${b.letter}: ${b.title}`, () => {
      selected = b.letter;
      zoom = 1;
      draw();
    });
    btn.className = 'tab-label';
    const close = button('×', () =>
      vscode.postMessage({ type: 'delete', letter: b.letter }),
    );
    close.className = 'tab-icon';
    close.title = t(`Delete board ${b.letter}`, `ボード ${b.letter} を削除`);
    tab.appendChild(rename);
    tab.appendChild(btn);
    tab.appendChild(close);
    list.appendChild(tab);
  }
  top.appendChild(list);

  top.appendChild(el('h2', `${board.letter}: ${board.title}`));
  if (board.description) {
    const desc = el('p', board.description);
    desc.className = 'desc';
    top.appendChild(desc);
  }

  const errorBox = el('div');
  errorBox.className = 'error';
  top.appendChild(errorBox);

  const stage = el('div');
  stage.className = 'stage';
  const canvas = el('div');
  canvas.className = 'canvas';
  stage.appendChild(canvas);
  // Drag to pan; Ctrl+wheel to zoom.
  stage.addEventListener('pointerdown', (e) => {
    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = stage.scrollLeft;
    const startTop = stage.scrollTop;
    const move = (ev: PointerEvent) => {
      stage.scrollLeft = startLeft - (ev.clientX - startX);
      stage.scrollTop = startTop - (ev.clientY - startY);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  stage.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoom = Math.min(4, Math.max(0.1, zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      applyZoom();
    },
    { passive: false },
  );
  top.appendChild(stage);
  currentBoard = board;
  currentCanvas = canvas;
  currentStage = stage;
  void renderDiagram(board, canvas, errorBox);

  const toolbar = el('div');
  toolbar.className = 'toolbar';
  const send = (type: string) =>
    vscode.postMessage({ type, letter: board.letter, includeIds });
  // Two groups that never interleave: output actions on the left,
  // view controls on the right. At narrow widths the right group
  // wraps as a unit to the next line, staying right-aligned.
  const leftGroup = el('div');
  leftGroup.className = 'tgroup';
  leftGroup.appendChild(
    iconButton(
      ICONS.copy,
      '(Mermaid)',
      t('Copy (Mermaid)', 'コピー(Mermaid)'),
      () => send('copyMermaid'),
    ),
  );
  leftGroup.appendChild(
    iconButton(
      ICONS.copy,
      '(Markdown)',
      t('Copy (Markdown)', 'コピー(Markdown)'),
      () => send('copyMarkdown'),
    ),
  );
  leftGroup.appendChild(
    iconButton(
      ICONS.newFile,
      t('(current board)', '(現在のボード)'),
      t(
        'Open Markdown (current board)',
        'Markdownを開く(現在のボード)',
      ),
      () => send('openMarkdown'),
    ),
  );
  leftGroup.appendChild(
    iconButton(
      ICONS.newFile,
      t('(all boards)', '(全ボード)'),
      t('Open Markdown (all boards)', 'Markdownを開く(全ボード)'),
      () => send('openAll'),
    ),
  );
  const label = el('label');
  const checkbox = el('input');
  checkbox.type = 'checkbox';
  checkbox.checked = includeIds;
  checkbox.addEventListener('change', () => {
    includeIds = checkbox.checked;
  });
  label.appendChild(checkbox);
  label.appendChild(
    document.createTextNode(t('Include IDs', 'ID を含める')),
  );
  leftGroup.appendChild(label);
  toolbar.appendChild(leftGroup);

  const rightGroup = el('div');
  rightGroup.className = 'tgroup right';
  rightGroup.appendChild(moveButton());
  rightGroup.appendChild(
    iconButton(ICONS.package, '', t('Update skill', 'スキルを更新'), () =>
      vscode.postMessage({ type: 'updateSkills' }),
    ),
  );
  rightGroup.appendChild(
    button('−', () => {
      zoom = Math.max(0.2, zoom / 1.2);
      applyZoom();
    }),
  );
  rightGroup.appendChild(
    button('＋', () => {
      zoom = Math.min(4, zoom * 1.2);
      applyZoom();
    }),
  );
  rightGroup.appendChild(
    button('100%', () => {
      zoom = 1;
      applyZoom();
    }),
  );
  rightGroup.appendChild(
    button(t('Fit', '全体表示'), () => {
      const svg = canvas.querySelector('svg');
      const naturalW = svg ? Number(svg.dataset.naturalWidth) : 0;
      const naturalH = svg ? Number(svg.dataset.naturalHeight) : 0;
      zoom =
        naturalW > 0 && naturalH > 0
          ? Math.min(
              1,
              (stage.clientWidth - 16) / naturalW,
              (stage.clientHeight - 16) / naturalH,
            )
          : 1;
      applyZoom();
    }),
  );
  toolbar.appendChild(rightGroup);
  top.appendChild(toolbar);

  if (board.history.length > 0) {
    const manage = el('div');
    manage.className = 'toolbar';
    const select = el('select');
    board.history.forEach((h, i) => {
      const opt = el(
        'option',
        `${h.updatedAt.slice(0, 16).replace('T', ' ')} ${h.title}`,
      );
      opt.value = String(i);
      select.appendChild(opt);
    });
    manage.appendChild(select);
    manage.appendChild(
      button(t('Restore', 'この版に戻す'), () =>
        vscode.postMessage({
          type: 'restore',
          letter: board.letter,
          index: Number(select.value),
        }),
      ),
    );
    top.appendChild(manage);
  }

  const divider = el('div');
  divider.className = 'divider';
  divider.title = t('Drag to resize', 'ドラッグで高さを変更');
  divider.addEventListener('pointerdown', (e) => {
    const startY = e.clientY;
    const startHeight = listHeight;
    const move = (ev: PointerEvent) => {
      listHeight = Math.min(
        window.innerHeight - 200,
        Math.max(40, startHeight - (ev.clientY - startY)),
      );
      const wrap = document.querySelector<HTMLElement>('.listwrap');
      if (wrap) wrap.style.height = `${listHeight}px`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });
  app.appendChild(divider);

  if (board.elements.length > 0) {
    const wrap = el('div');
    wrap.className = 'listwrap';
    wrap.style.height = `${listHeight}px`;
    const ul = el('ul');
    ul.className = 'elements';
    for (const element of board.elements) {
      const li = el('li');
      const badge = el('span', element.id);
      badge.className = 'eid';
      li.appendChild(badge);
      li.appendChild(document.createTextNode(element.name));
      ul.appendChild(li);
    }
    wrap.appendChild(ul);
    app.appendChild(wrap);
  }
}

window.addEventListener('message', (event) => {
  const msg = event.data as { type: string; ja: boolean; boards: BoardInfo[] };
  if (msg.type === 'state') {
    ja = msg.ja;
    boards = msg.boards;
    draw();
  }
});

vscode.postMessage({ type: 'ready' });
