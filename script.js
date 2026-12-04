'use strict';

/* Antarmuka game catur. Aturan permainan ada di engine.js. */
(() => {
  const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟\uFE0E' };
  const NAMES = { K: 'raja', Q: 'menteri', R: 'benteng', B: 'gajah', N: 'kuda', P: 'pion' };
  const COLOR_NAME = { w: 'putih', b: 'hitam' };
  const VALUE = { Q: 9, R: 5, B: 3, N: 3, P: 1, K: 0 };

  const $ = (id) => document.getElementById(id);
  const boardEl = $('board');
  const statusEl = $('status');
  const modeEl = $('mode');
  const levelEl = $('level');
  const levelField = $('level-field');
  const movesEl = $('moves');
  const promoEl = $('promo');
  const capturedEl = { w: $('captured-w'), b: $('captured-b') };

  let positions = [];     // riwayat posisi (state)
  let log = [];           // riwayat langkah: { move, text, captured, mover }
  let selected = null;    // { r, c } bidak yang dipilih
  let legal = [];         // langkah legal dari bidak terpilih
  let status = null;      // hasil gameStatus untuk posisi saat ini
  let flipped = false;
  let busy = false;       // true saat komputer berpikir
  let token = 0;          // membatalkan giliran komputer yang tertunda
  let roving = { r: 6, c: 4 }; // kotak yang bisa difokus dengan Tab
  let pendingPromo = null;

  const squares = Array.from({ length: 8 }, () => Array(8));
  const current = () => positions[positions.length - 1];
  const playerIsFree = (color) => modeEl.value === 'pvp' || color === 'w';

  /* ---------- Membangun papan ---------- */

  function buildBoard() {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sq';
        btn.dataset.r = r;
        btn.dataset.c = c;
        const piece = document.createElement('span');
        piece.className = 'piece';
        btn.appendChild(piece);
        squares[r][c] = btn;
      }
    }
  }

  /** Susun urutan kotak sesuai arah papan (putih di bawah atau hitam di bawah). */
  function layout() {
    boardEl.textContent = '';
    for (let i = 0; i < 64; i++) {
      const r = flipped ? 7 - Math.floor(i / 8) : Math.floor(i / 8);
      const c = flipped ? 7 - (i % 8) : i % 8;
      const btn = squares[r][c];
      btn.querySelectorAll('.coord').forEach((n) => n.remove());
      if (i >= 56) btn.appendChild(coord('file', E.FILES[c]));
      if (i % 8 === 0) btn.appendChild(coord('rank', String(8 - r)));
      boardEl.appendChild(btn);
    }
  }

  function coord(kind, text) {
    const span = document.createElement('span');
    span.className = 'coord ' + kind;
    span.textContent = text;
    span.setAttribute('aria-hidden', 'true');
    return span;
  }

  /* ---------- Render ---------- */

  function update() {
    const s = current();
    status = E.gameStatus(s);

    legal = selected && !status.over
      ? status.moves.filter((m) => m.fr === selected.r && m.fc === selected.c)
      : [];
    const targets = new Map(legal.map((m) => [m.tr * 8 + m.tc, !!(s.board[m.tr][m.tc] || m.ep)]));

    const last = log.length ? log[log.length - 1].move : null;
    const king = status.check ? E.findKing(s.board, s.turn) : null;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const btn = squares[r][c];
        const p = s.board[r][c];
        const classes = ['sq', (r + c) % 2 === 0 ? 'light' : 'dark'];
        if (selected && selected.r === r && selected.c === c) classes.push('selected');
        if (last && ((last.fr === r && last.fc === c) || (last.tr === r && last.tc === c))) classes.push('last');
        if (king && king.r === r && king.c === c) classes.push('check');
        if (targets.has(r * 8 + c)) classes.push('target');
        if (targets.get(r * 8 + c)) classes.push('capture');
        btn.className = classes.join(' ');

        const pieceEl = btn.querySelector('.piece');
        pieceEl.textContent = p ? GLYPH[p[1]] : '';
        pieceEl.className = 'piece' + (p ? ' ' + p[0] : '');

        const name = E.sq(r, c);
        btn.setAttribute('aria-label', p ? `${name}, ${NAMES[p[1]]} ${COLOR_NAME[p[0]]}` : name);
        btn.tabIndex = roving.r === r && roving.c === c ? 0 : -1;
      }
    }

    renderStatus(s);
    renderCaptured();
    renderMoves();
    $('undo').disabled = log.length === 0;
  }

  function renderStatus(s) {
    let text;
    if (status.over) {
      if (status.result === 'checkmate') text = `Skakmat! ${cap(COLOR_NAME[status.winner])} menang.`;
      else if (status.result === 'stalemate') text = 'Remis: tidak ada langkah sah (stalemate).';
      else if (status.result === 'fifty') text = 'Remis: aturan 50 langkah.';
      else text = 'Remis: bidak tersisa tidak cukup untuk skakmat.';
    } else if (busy) {
      text = 'Komputer berpikir…';
    } else {
      text = `Giliran ${COLOR_NAME[s.turn]}` + (status.check ? ' — skak!' : '');
    }
    statusEl.textContent = text;
  }

  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  function renderCaptured() {
    for (const color of ['w', 'b']) {
      const taken = log
        .filter((e) => e.mover === color && e.captured)
        .map((e) => e.captured[1])
        .sort((a, b) => VALUE[b] - VALUE[a]);
      capturedEl[color].textContent = '';
      for (const type of taken) {
        const span = document.createElement('span');
        span.className = color === 'w' ? 'b' : 'w'; // warna bidak yang dimakan
        span.textContent = GLYPH[type];
        capturedEl[color].appendChild(span);
      }
    }
  }

  function renderMoves() {
    movesEl.textContent = '';
    for (let i = 0; i < log.length; i += 2) {
      const li = document.createElement('li');
      for (const entry of [log[i], log[i + 1]]) {
        if (!entry) continue;
        const span = document.createElement('span');
        span.textContent = entry.text;
        li.appendChild(span);
      }
      movesEl.appendChild(li);
    }
    movesEl.scrollTop = movesEl.scrollHeight;
  }

  /* ---------- Bermain ---------- */

  function play(move) {
    const prev = current();
    const next = E.applyMove(prev, move);
    const st = E.gameStatus(next);
    const suffix = st.result === 'checkmate' ? '#' : st.check ? '+' : '';
    log.push({ move, text: E.notate(prev, move, suffix), captured: next.captured, mover: prev.turn });
    positions.push(next);
    selected = null;
    update();
    maybeComputerMove();
  }

  function maybeComputerMove() {
    if (modeEl.value !== 'ai' || status.over || current().turn !== 'b') return;
    busy = true;
    update();
    const mine = ++token;
    setTimeout(() => {
      if (mine !== token) return; // dibatalkan (game baru / undo)
      const move = E.chooseMove(current(), Number(levelEl.value));
      busy = false;
      if (move) play(move);
      else update();
    }, 60);
  }

  function onSquare(r, c) {
    roving = { r, c };
    if (status.over || busy) return update();
    const s = current();

    if (selected) {
      const candidates = legal.filter((m) => m.tr === r && m.tc === c);
      if (candidates.length) {
        if (candidates[0].promo) return openPromo(candidates);
        return play(candidates[0]);
      }
    }

    const p = s.board[r][c];
    selected = p && p[0] === s.turn && playerIsFree(p[0]) ? { r, c } : null;
    update();
  }

  /* ---------- Promosi pion ---------- */

  function openPromo(candidates) {
    pendingPromo = candidates;
    const color = current().turn;
    promoEl.querySelectorAll('button').forEach((btn) => {
      btn.className = color;
      btn.textContent = GLYPH[btn.dataset.p];
    });
    promoEl.showModal();
  }

  promoEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-p]');
    if (!btn || !pendingPromo) return;
    const move = pendingPromo.find((m) => m.promo === btn.dataset.p);
    pendingPromo = null;
    promoEl.close();
    if (move) play(move);
  });
  promoEl.addEventListener('cancel', () => { pendingPromo = null; });

  /* ---------- Kontrol ---------- */

  function newGame() {
    token++;
    busy = false;
    positions = [E.initialState()];
    log = [];
    selected = null;
    flipped = false;
    roving = { r: 6, c: 4 };
    layout();
    update();
  }

  function undo() {
    token++;
    busy = false;
    if (!log.length) return;
    const popped = log.pop();
    positions.pop();
    // Jika yang dibatalkan langkah komputer, batalkan juga langkah pemain sebelumnya.
    if (modeEl.value === 'ai' && popped.mover === 'b' && log.length) {
      log.pop();
      positions.pop();
    }
    selected = null;
    update();
  }

  $('new-game').addEventListener('click', newGame);
  $('undo').addEventListener('click', undo);
  $('flip').addEventListener('click', () => { flipped = !flipped; layout(); update(); });
  modeEl.addEventListener('change', () => {
    levelField.hidden = modeEl.value !== 'ai';
    newGame();
  });

  boardEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.sq');
    if (btn) onSquare(Number(btn.dataset.r), Number(btn.dataset.c));
  });

  // Navigasi papan dengan tombol panah (satu tab stop untuk seluruh papan).
  boardEl.addEventListener('keydown', (e) => {
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const d = moves[e.key];
    if (!d) return;
    e.preventDefault();
    const sign = flipped ? -1 : 1;
    const r = Math.min(7, Math.max(0, roving.r + d[0] * sign));
    const c = Math.min(7, Math.max(0, roving.c + d[1] * sign));
    roving = { r, c };
    squares.forEach((row, rr) => row.forEach((b, cc) => { b.tabIndex = rr === r && cc === c ? 0 : -1; }));
    squares[r][c].focus();
  });

  /* ---------- Mulai ---------- */

  buildBoard();
  newGame();
})();
