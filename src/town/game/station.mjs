const size = 5;
const depot = 10;
const station = 14;
const engineInset = 36;
const insideBoard = (value) => Math.min(size * 100 - engineInset, Math.max(engineInset, value));
const points = [
  [50, 0],
  [100, 50],
  [50, 100],
  [0, 50],
];
const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const turns = { straight: [3, 1], curve: [0, 1] };
const names = { straight: '直轨', curve: '弯轨' };
const directionNames = ['上', '右', '下', '左'];
const gate = (index) => index === depot || index === station;
const facing = (piece) => turns[piece.kind].map((dir) => (dir + piece.rotation) % 4);
const freshTrack = (kind = 'straight', rotation = 0) => ({ kind, rotation });

function emptyBoard() {
  return Array.from({ length: size * size }, (_, index) => (gate(index) ? freshTrack() : null));
}

function cleanBoard(value) {
  const board = emptyBoard();
  if (!Array.isArray(value)) return board;
  board.forEach((_, index) => {
    const piece = value[index];
    if (!gate(index) && piece && Object.hasOwn(turns, piece.kind) && Number.isInteger(piece.rotation)) {
      board[index] = freshTrack(piece.kind, ((piece.rotation % 4) + 4) % 4);
    }
  });
  return board;
}

function restore(saved) {
  if (Array.isArray(saved?.board)) {
    return {
      board: cleanBoard(saved.board),
      savedBoard: Array.isArray(saved.savedBoard) ? cleanBoard(saved.savedBoard) : null,
    };
  }
  const board = emptyBoard();
  if (saved?.parts?.length) {
    if (saved.parts[0] === 1) {
      [
        [11, 'curve', 3],
        [6, 'curve', 1],
        [7, 'straight', 0],
        [8, 'curve', 2],
        [13, 'curve', 0],
      ].forEach(([index, kind, rotation]) => {
        board[index] = freshTrack(kind, rotation);
      });
    } else {
      [11, 12, 13].forEach((index) => {
        board[index] = freshTrack();
      });
    }
  }
  return { board, savedBoard: saved?.saved ? cleanBoard(board) : null };
}

function pack(state) {
  return {
    board: cleanBoard(state.board),
    savedBoard: state.savedBoard ? cleanBoard(state.savedBoard) : null,
    parts: state.board.flatMap((piece, index) => (piece && !gate(index) ? [index] : [])),
    saved: Boolean(state.savedBoard),
  };
}

function shifted(point, index) {
  return [point[0] + (index % size) * 100, point[1] + Math.floor(index / size) * 100];
}

function pointList(point) {
  return point.join(' ');
}

function segment(from, to, kind, index = 0) {
  const end = pointList(shifted(points[to], index));
  return kind === 'straight' ? `L${end}` : `Q${pointList(shifted([50, 50], index))} ${end}`;
}

function trace(board) {
  const path = ['M0 250'];
  const visited = new Set();
  let index = depot;
  let incoming = 3;
  while (true) {
    const piece = board[index];
    const ports = piece ? facing(piece) : [];
    if (visited.has(index) || !ports.includes(incoming)) {
      return { path: path.join(' '), stop: index, passed: false, edge: false };
    }
    visited.add(index);
    const outgoing = ports.find((port) => port !== incoming);
    path.push(segment(incoming, outgoing, piece.kind, index));
    if (index === station && outgoing === 1)
      return { path: path.join(' '), stop: index, passed: true, edge: false };
    const [dx, dy] = directions[outgoing];
    const col = (index % size) + dx;
    const row = Math.floor(index / size) + dy;
    if (col < 0 || row < 0 || col >= size || row >= size) {
      return { path: path.join(' '), stop: index, passed: false, edge: true };
    }
    index = row * size + col;
    incoming = (outgoing + 2) % 4;
  }
}

const trainDrawing =
  '<rect x="-29" y="-16" width="58" height="32" rx="9" fill="#e36e59" stroke="#64465b" stroke-width="3"/><rect x="-23" y="-12" width="20" height="24" rx="5" fill="#f5ae70"/><rect x="-18" y="-8" width="8" height="16" rx="3" fill="#fce6b3"/><path d="M6-9h12q6 0 6 6v6q0 6-6 6H6z" fill="#f0b453"/><path d="M18-5v10" stroke="#fff2bd" stroke-width="3" stroke-linecap="round"/><path d="M-20-18h9m12 0h9m-29 36h9m12 0h9" stroke="#4d5875" stroke-width="4" stroke-linecap="round"/>';

function trackArt(piece) {
  const [from, to] = facing(piece);
  const path = `M${pointList(points[from])} ${segment(from, to, piece.kind)}`;
  const tint = piece.kind === 'curve' ? '#c98766' : '#6795a4';
  const paleTint = piece.kind === 'curve' ? '#f6d9b5' : '#d8ecdf';
  return `<svg class="station-track-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <path d="${path}" fill="none" stroke="#f4e8ca" stroke-width="32"/>
    <path d="${path}" fill="none" stroke="#927d63" stroke-width="26" stroke-dasharray="5 12"/>
    <path d="${path}" fill="none" stroke="${tint}" stroke-width="18"/>
    <path d="${path}" fill="none" stroke="${paleTint}" stroke-width="10"/>
    <path d="${path}" fill="none" stroke="${tint}" stroke-width="2"/>
  </svg>`;
}

function sameBoard(a, b) {
  return b && JSON.stringify(a) === JSON.stringify(b);
}

function caption(index, piece) {
  if (index === depot) return '出发车库';
  if (index === station) return '到站月台';
  const cell = `第${Math.floor(index / size) + 1}行第${(index % size) + 1}格`;
  return piece
    ? `${cell}，${names[piece.kind]}，连向${facing(piece)
        .map((dir) => directionNames[dir])
        .join('和')}`
    : `${cell}，空地`;
}

function helper(text, action) {
  return `<button class="station-button station-button-quiet" type="button" data-station-action="${action}">${text}</button>`;
}

function content(state, controls) {
  const { kind, rotation, selected, moving, message, stop } = controls;
  const selectedPiece = selected === null ? null : state.board[selected];
  return `<header class="station-heading">
      <div><h1>一起搭小车站</h1><p>把左边车库的轨道接到右边月台。车跑到哪儿，由你搭的路决定。</p></div>
      <img src="/town/train.webp" alt="" class="station-banner">
    </header>
    <div class="station-layout">
      <section class="station-board" aria-labelledby="station-board-title">
        <div class="station-board-head"><h2 id="station-board-title">我的轨道板</h2><button class="station-button station-button-primary" type="button" data-station-action="ride">发车试试</button></div>
        <div class="station-field">
          <div class="station-grid" role="group" aria-label="五行五列轨道板">
            ${state.board
              .map((piece, index) => {
                const inside = `${piece ? trackArt(piece) : ''}${gate(index) ? `<span class="station-place">${index === depot ? '车库' : '月台'}</span>` : ''}`;
                const label = caption(index, piece);
                if (gate(index)) return `<div class="station-gate" aria-label="${label}">${inside}</div>`;
                return `<button class="station-cell ${piece ? 'station-has-track' : ''} ${stop === index ? 'station-break' : ''}" type="button"
                aria-label="${label}" aria-pressed="${selected === index}" data-station-cell="${index}">${inside}</button>`;
              })
              .join('')}
          </div>
          <svg viewBox="0 0 500 500" class="station-engine-overlay" aria-hidden="true" focusable="false">
            <path data-station-route fill="none" d="M0 250"/>
            <g data-station-engine transform="translate(${engineInset} 250)">${trainDrawing}</g>
          </svg>
        </div>
        <p class="station-note" role="status" data-station-note>${message}</p>
      </section>
      <section class="station-control" aria-labelledby="station-tray-title">
        <h2 id="station-tray-title">轨道盒</h2>
        <p>拖到空格，或先选轨道，再点空格。</p>
        <div class="station-pickers">
          ${Object.entries(names)
            .map(
              ([type, name]) =>
                `<button type="button" class="station-choice" aria-pressed="${kind === type && selected === null}" data-station-piece="${type}">${trackArt(freshTrack(type, kind === type ? rotation : 0))}<span>${name}</span></button>`,
            )
            .join('')}
        </div>
        <div class="station-actions" aria-label="编辑轨道">
          ${helper('转方向', 'rotate')}
          ${helper(moving ? '放下轨道' : '搬一格', 'move')}
          ${helper('拿走', 'erase')}
        </div>
        <p class="station-editor-caption">
          ${moving ? '点你想搬到的格子。' : selectedPiece ? `选中了${names[selectedPiece.kind]}。` : '也可以点一块已经铺好的轨道，再移动或拿走。'}
        </p>
        <div class="station-actions station-actions-save">
          <button class="station-button station-button-quiet" type="button" data-station-action="save" ${sameBoard(state.board, state.savedBoard) ? 'disabled' : ''}>${sameBoard(state.board, state.savedBoard) ? '轨道已保存' : '保存轨道'}</button>
          ${helper('重新搭', 'reset')}
          ${state.savedBoard && !sameBoard(state.board, state.savedBoard) ? helper('打开存好的轨道', 'restore') : ''}
        </div>
      </section>
    </div>`;
}

function defaultControls() {
  return {
    kind: 'straight',
    rotation: 0,
    selected: null,
    moving: false,
    stop: null,
    message: '先给小车接一段路。',
  };
}

export function mountStation(root, saved, callbacks) {
  const screen = document.createElement('section');
  screen.className = 'station-screen';
  root.replaceChildren(screen);
  const lifetime = new AbortController();
  let state = restore(saved);
  const controls = defaultControls();
  let activeRun = null;
  let frame = 0;
  let ignoreClickUntil = 0;
  let stopDrag;

  function draw(focus) {
    cancelAnimationFrame(frame);
    activeRun = null;
    screen.innerHTML = content(state, controls);
    if (focus) screen.querySelector(focus)?.focus({ preventScroll: true });
  }

  function update(board, focus, changedControls) {
    const next = { ...state, board };
    if (!callbacks.onChange(pack(next))) return;
    state = next;
    Object.assign(controls, changedControls);
    controls.stop = null;
    controls.message = '摆好了。想试试这条路，就发车。';
    draw(focus);
  }

  function activateCell(index) {
    if (controls.moving && controls.selected !== null) {
      const board = [...state.board];
      [board[index], board[controls.selected]] = [board[controls.selected], board[index]];
      update(board, `[data-station-cell="${index}"]`, { selected: index, moving: false });
    } else if (state.board[index]) {
      controls.selected = index;
      controls.moving = false;
      draw(`[data-station-cell="${index}"]`);
    } else {
      const board = [...state.board];
      board[index] = freshTrack(controls.kind, controls.rotation);
      update(board, `[data-station-cell="${index}"]`, { selected: null });
    }
  }

  function showRunState(text, label) {
    screen.querySelector('[data-station-note]').textContent = text;
    screen.querySelector('[data-station-action="ride"]').textContent = label;
  }

  function travel() {
    if (activeRun) {
      if (activeRun.paused) {
        activeRun.paused = false;
        activeRun.previous = null;
        showRunState('小车接着走。', '停一下');
        frame = requestAnimationFrame(tick);
      } else {
        activeRun.paused = true;
        cancelAnimationFrame(frame);
        showRunState('小车先停一下。', '继续发车');
      }
      return;
    }
    screen.querySelector('.station-break')?.classList.remove('station-break');
    controls.stop = null;
    const result = trace(state.board);
    const path = screen.querySelector('[data-station-route]');
    path.setAttribute('d', result.path);
    activeRun = { path, result, length: path.getTotalLength(), distance: 0, previous: null, paused: false };
    if (
      document.documentElement.classList.contains('reduce-motion') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      activeRun.distance = activeRun.length;
      tick(performance.now());
    } else {
      showRunState('小车出发了。', '停一下');
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(time) {
    if (!activeRun || !screen.isConnected) return;
    const run = activeRun;
    run.distance = Math.min(
      run.length,
      run.distance + (run.previous === null ? 0 : (time - run.previous) * 0.28),
    );
    run.previous = time;
    const { x, y } = run.path.getPointAtLength(Math.max(20, run.distance));
    const a = run.path.getPointAtLength(Math.max(0, run.distance - 2));
    const b = run.path.getPointAtLength(Math.min(run.length, run.distance + 2));
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    screen
      .querySelector('[data-station-engine]')
      .setAttribute('transform', `translate(${insideBoard(x)} ${insideBoard(y)}) rotate(${angle})`);
    if (run.distance < run.length) {
      frame = requestAnimationFrame(tick);
      return;
    }
    activeRun = null;
    if (run.result.passed) {
      controls.message = '到站了！还可以搭另一条路。';
    } else {
      controls.stop = run.result.stop;
      screen.querySelector(`[data-station-cell="${controls.stop}"]`)?.classList.add('station-break');
      controls.message = run.result.edge
        ? '小车在地图边停下了。把轨道转回来试试。'
        : '小车在断开的地方停下了。看看标出来的格子。';
    }
    showRunState(controls.message, '再跑一趟');
  }

  screen.addEventListener(
    'click',
    (event) => {
      if (event.detail && performance.now() < ignoreClickUntil) return;
      const button = event.target.closest?.('button');
      if (!button || button.disabled) return;
      const { stationCell, stationPiece, stationAction } = button.dataset;
      if (stationCell !== undefined) {
        activateCell(Number(stationCell));
        return;
      }
      if (Object.hasOwn(names, stationPiece)) {
        if (controls.kind !== stationPiece) controls.rotation = 0;
        controls.kind = stationPiece;
        controls.selected = null;
        controls.moving = false;
        draw(`[data-station-piece="${stationPiece}"]`);
        return;
      }
      const focus = `[data-station-action="${stationAction}"]`;
      const index = controls.selected;
      if (stationAction === 'ride') travel();
      if (stationAction === 'rotate') {
        if (index !== null) {
          const board = [...state.board];
          const piece = board[index];
          board[index] = freshTrack(piece.kind, (piece.rotation + 1) % 4);
          update(board, focus);
        } else {
          controls.rotation = (controls.rotation + 1) % 4;
          draw(focus);
        }
      }
      if (stationAction === 'move') {
        if (index === null) controls.message = '先选一格已经铺好的轨道。';
        else controls.moving = !controls.moving;
        draw(focus);
      }
      if (stationAction === 'erase') {
        if (index === null) {
          controls.message = '先选一格已经铺好的轨道。';
          draw(focus);
          return;
        }
        const board = [...state.board];
        board[index] = null;
        update(board, `[data-station-cell="${index}"]`, { selected: null, moving: false });
      }
      if (stationAction === 'save') {
        const next = { ...state, savedBoard: cleanBoard(state.board) };
        if (!callbacks.onChange(pack(next))) return;
        state = next;
        controls.message = '轨道存好了。下次可以接着搭。';
        draw('[data-station-action="reset"]');
      }
      if (stationAction === 'reset' || stationAction === 'restore') {
        const board = stationAction === 'reset' ? emptyBoard() : cleanBoard(state.savedBoard);
        update(board, '[data-station-piece="straight"]', defaultControls());
      }
    },
    { signal: lifetime.signal },
  );

  screen.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      const button = event.target.closest?.('button');
      if (!button) return;
      const source = button.dataset.stationCell !== undefined ? Number(button.dataset.stationCell) : null;
      const kind = button.dataset.stationPiece;
      const piece =
        source !== null
          ? state.board[source]
          : Object.hasOwn(names, kind)
            ? freshTrack(kind, controls.kind === kind ? controls.rotation : 0)
            : null;
      if (!piece) return;
      stopDrag?.();
      const { clientX, clientY, pointerId } = event;
      const controller = new AbortController();
      const options = { signal: controller.signal };
      let ghost = null;
      function clean() {
        controller.abort();
        ghost?.remove();
        stopDrag = undefined;
      }
      stopDrag = clean;
      window.addEventListener(
        'pointermove',
        (move) => {
          if (move.pointerId !== pointerId) return;
          if (!ghost && Math.hypot(move.clientX - clientX, move.clientY - clientY) > 7) {
            ghost = document.createElement('div');
            ghost.className = 'station-ghost';
            ghost.innerHTML = trackArt(piece);
            screen.appendChild(ghost);
          }
          if (ghost) {
            ghost.style.left = `${move.clientX}px`;
            ghost.style.top = `${move.clientY}px`;
          }
        },
        options,
      );
      window.addEventListener(
        'pointerup',
        (up) => {
          if (up.pointerId !== pointerId) return;
          const wasDragging = Boolean(ghost);
          clean();
          if (!wasDragging) return;
          ignoreClickUntil = performance.now() + 220;
          const target = document.elementFromPoint(up.clientX, up.clientY)?.closest('[data-station-cell]');
          if (!target || !screen.contains(target)) return;
          const index = Number(target.dataset.stationCell);
          const board = [...state.board];
          if (source !== null) board[source] = board[index];
          board[index] = piece;
          update(board, `[data-station-cell="${index}"]`, {
            selected: source === null ? null : index,
            moving: false,
          });
        },
        options,
      );
      window.addEventListener(
        'pointercancel',
        (cancel) => {
          if (cancel.pointerId === pointerId) clean();
        },
        options,
      );
      window.addEventListener('blur', clean, options);
    },
    { signal: lifetime.signal },
  );

  draw();
  return () => {
    lifetime.abort();
    stopDrag?.();
    cancelAnimationFrame(frame);
    activeRun = null;
    screen.remove();
  };
}
