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
    const emptyBar = el('div');
    emptyBar.className = 'toolbar';
    emptyBar.appendChild(
      button(t('Update skill', 'スキルを更新'), () =>
        vscode.postMessage({ type: 'updateSkills' }),
      ),
    );
    app.appendChild(emptyBar);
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
  toolbar.appendChild(
    button(t('Copy (Mermaid)', 'コピー(Mermaid)'), () => send('copyMermaid')),
  );
  toolbar.appendChild(
    button(t('Copy (Markdown)', 'コピー(Markdown)'), () =>
      send('copyMarkdown'),
    ),
  );
  toolbar.appendChild(
    button(t('Open Markdown (single)', 'Markdownを開く(単一)'), () =>
      send('openMarkdown'),
    ),
  );
  toolbar.appendChild(
    button(t('Open Markdown (all)', 'Markdownを開く(統合)'), () =>
      send('openAll'),
    ),
  );
  toolbar.appendChild(
    button('−', () => {
      zoom = Math.max(0.2, zoom / 1.2);
      applyZoom();
    }),
  );
  toolbar.appendChild(
    button('＋', () => {
      zoom = Math.min(4, zoom * 1.2);
      applyZoom();
    }),
  );
  toolbar.appendChild(
    button('100%', () => {
      zoom = 1;
      applyZoom();
    }),
  );
  toolbar.appendChild(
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
  toolbar.appendChild(label);
  top.appendChild(toolbar);

  const manage = el('div');
  manage.className = 'toolbar';
  if (board.history.length > 0) {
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
  }
  manage.appendChild(
    button(t('Update skill', 'スキルを更新'), () =>
      vscode.postMessage({ type: 'updateSkills' }),
    ),
  );
  top.appendChild(manage);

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
