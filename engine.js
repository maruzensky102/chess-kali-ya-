'use strict';

/*
 * Mesin catur (tanpa DOM) — bisa dipakai di browser maupun Node.js.
 *
 * Papan: array 8x8. Baris 0 = rank 8 (sisi hitam), baris 7 = rank 1 (sisi putih).
 * Bidak ditulis sebagai string dua huruf: warna ('w'/'b') + jenis (K Q R B N P),
 * contoh: 'wK' = raja putih, 'bP' = pion hitam. Kotak kosong = null.
 */

const FILES = 'abcdefgh';
const VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };

const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
const opp = (color) => (color === 'w' ? 'b' : 'w');
const sq = (r, c) => FILES[c] + (8 - r);

function initialState() {
  const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  back.forEach((type, c) => {
    board[0][c] = 'b' + type;
    board[7][c] = 'w' + type;
  });
  for (let c = 0; c < 8; c++) {
    board[1][c] = 'bP';
    board[6][c] = 'wP';
  }
  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null, // kotak target en passant: {r, c}
    halfmove: 0, // untuk aturan 50 langkah
  };
}

function cloneState(s) {
  return {
    board: s.board.map((row) => row.slice()),
    turn: s.turn,
    castling: { ...s.castling },
    ep: s.ep ? { ...s.ep } : null,
    halfmove: s.halfmove,
  };
}

function findKing(board, color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === color + 'K') return { r, c };
    }
  }
  return null;
}

/** Apakah kotak (r, c) diserang oleh bidak warna `by`? */
function isAttacked(board, r, c, by) {
  const pr = by === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    if (inside(pr, c + dc) && board[pr][c + dc] === by + 'P') return true;
  }
  for (const [dr, dc] of KNIGHT) {
    const rr = r + dr, cc = c + dc;
    if (inside(rr, cc) && board[rr][cc] === by + 'N') return true;
  }
  for (const [dr, dc] of KING) {
    const rr = r + dr, cc = c + dc;
    if (inside(rr, cc) && board[rr][cc] === by + 'K') return true;
  }
  for (const [dirs, types] of [[DIAG, 'BQ'], [ORTH, 'RQ']]) {
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (inside(rr, cc)) {
        const p = board[rr][cc];
        if (p) {
          if (p[0] === by && types.includes(p[1])) return true;
          break;
        }
        rr += dr;
        cc += dc;
      }
    }
  }
  return false;
}

function inCheck(s, color) {
  const k = findKing(s.board, color);
  return k ? isAttacked(s.board, k.r, k.c, opp(color)) : false;
}

function pawnMoves(s, r, c, color, out) {
  const b = s.board;
  const dir = color === 'w' ? -1 : 1;
  const start = color === 'w' ? 6 : 1;
  const last = color === 'w' ? 0 : 7;
  const add = (tr, tc, extra) => {
    if (tr === last) {
      for (const promo of ['Q', 'R', 'B', 'N']) out.push({ fr: r, fc: c, tr, tc, promo });
    } else {
      out.push({ fr: r, fc: c, tr, tc, ...extra });
    }
  };

  const r1 = r + dir;
  if (inside(r1, c) && !b[r1][c]) {
    add(r1, c);
    if (r === start && !b[r + 2 * dir][c]) {
      out.push({ fr: r, fc: c, tr: r + 2 * dir, tc: c, double: true });
    }
  }
  for (const dc of [-1, 1]) {
    const cc = c + dc;
    if (!inside(r1, cc)) continue;
    const q = b[r1][cc];
    if (q && q[0] !== color) add(r1, cc);
    else if (!q && s.ep && s.ep.r === r1 && s.ep.c === cc) {
      out.push({ fr: r, fc: c, tr: r1, tc: cc, ep: true });
    }
  }
}

function castleMoves(s, r, c, color, out) {
  const b = s.board;
  const row = color === 'w' ? 7 : 0;
  if (r !== row || c !== 4) return;
  const enemy = opp(color);
  if (isAttacked(b, row, 4, enemy)) return;

  if (
    s.castling[color + 'K'] && b[row][7] === color + 'R' &&
    !b[row][5] && !b[row][6] &&
    !isAttacked(b, row, 5, enemy) && !isAttacked(b, row, 6, enemy)
  ) {
    out.push({ fr: row, fc: 4, tr: row, tc: 6, castle: 'K' });
  }
  if (
    s.castling[color + 'Q'] && b[row][0] === color + 'R' &&
    !b[row][1] && !b[row][2] && !b[row][3] &&
    !isAttacked(b, row, 3, enemy) && !isAttacked(b, row, 2, enemy)
  ) {
    out.push({ fr: row, fc: 4, tr: row, tc: 2, castle: 'Q' });
  }
}

/** Langkah pseudo-legal (belum memeriksa apakah raja sendiri jadi terancam). */
function pseudoMoves(s, color) {
  const b = s.board;
  const moves = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p || p[0] !== color) continue;
      const type = p[1];

      if (type === 'P') {
        pawnMoves(s, r, c, color, moves);
      } else if (type === 'N' || type === 'K') {
        for (const [dr, dc] of type === 'N' ? KNIGHT : KING) {
          const rr = r + dr, cc = c + dc;
          if (!inside(rr, cc)) continue;
          const q = b[rr][cc];
          if (!q || q[0] !== color) moves.push({ fr: r, fc: c, tr: rr, tc: cc });
        }
        if (type === 'K') castleMoves(s, r, c, color, moves);
      } else {
        const dirs = type === 'B' ? DIAG : type === 'R' ? ORTH : [...DIAG, ...ORTH];
        for (const [dr, dc] of dirs) {
          let rr = r + dr, cc = c + dc;
          while (inside(rr, cc)) {
            const q = b[rr][cc];
            if (!q) {
              moves.push({ fr: r, fc: c, tr: rr, tc: cc });
            } else {
              if (q[0] !== color) moves.push({ fr: r, fc: c, tr: rr, tc: cc });
              break;
            }
            rr += dr;
            cc += dc;
          }
        }
      }
    }
  }
  return moves;
}

/** Jalankan langkah, kembalikan state baru (state lama tidak berubah). */
function applyMove(s, m) {
  const n = cloneState(s);
  const b = n.board;
  const piece = b[m.fr][m.fc];
  const color = piece[0];
  const type = piece[1];
  let captured = b[m.tr][m.tc];

  b[m.fr][m.fc] = null;
  if (m.ep) {
    captured = b[m.fr][m.tc];
    b[m.fr][m.tc] = null;
  }
  b[m.tr][m.tc] = m.promo ? color + m.promo : piece;

  if (m.castle) {
    const row = m.fr;
    if (m.castle === 'K') {
      b[row][5] = b[row][7];
      b[row][7] = null;
    } else {
      b[row][3] = b[row][0];
      b[row][0] = null;
    }
  }

  if (type === 'K') {
    n.castling[color + 'K'] = false;
    n.castling[color + 'Q'] = false;
  }
  const touch = (r, c) => {
    if (r === 7 && c === 0) n.castling.wQ = false;
    if (r === 7 && c === 7) n.castling.wK = false;
    if (r === 0 && c === 0) n.castling.bQ = false;
    if (r === 0 && c === 7) n.castling.bK = false;
  };
  touch(m.fr, m.fc);
  touch(m.tr, m.tc);

  n.ep = m.double ? { r: (m.fr + m.tr) / 2, c: m.fc } : null;
  n.halfmove = type === 'P' || captured ? 0 : s.halfmove + 1;
  n.turn = opp(color);
  n.captured = captured || null; // bidak yang dimakan pada langkah ini
  return n;
}

/** Semua langkah legal untuk pemain yang sedang giliran. */
function legalMoves(s) {
  return pseudoMoves(s, s.turn).filter((m) => {
    const n = applyMove(s, m);
    const k = findKing(n.board, s.turn);
    return !isAttacked(n.board, k.r, k.c, opp(s.turn));
  });
}

function insufficientMaterial(board) {
  const others = [];
  for (const row of board) {
    for (const p of row) if (p && p[1] !== 'K') others.push(p[1]);
  }
  if (others.length === 0) return true;
  return others.length === 1 && (others[0] === 'B' || others[0] === 'N');
}

/**
 * Status permainan:
 *  { over: false, check, moves }
 *  { over: true, result: 'checkmate' | 'stalemate' | 'fifty' | 'material', winner?, check }
 */
function gameStatus(s) {
  const moves = legalMoves(s);
  const check = inCheck(s, s.turn);
  if (moves.length === 0) {
    return check
      ? { over: true, result: 'checkmate', winner: opp(s.turn), check }
      : { over: true, result: 'stalemate', check };
  }
  if (s.halfmove >= 100) return { over: true, result: 'fifty', check };
  if (insufficientMaterial(s.board)) return { over: true, result: 'material', check };
  return { over: false, check, moves };
}

/** Notasi ringkas (mirip SAN, tanpa disambiguasi). */
function notate(prev, m, suffix = '') {
  if (m.castle) return (m.castle === 'K' ? 'O-O' : 'O-O-O') + suffix;
  const type = prev.board[m.fr][m.fc][1];
  const isCapture = prev.board[m.tr][m.tc] || m.ep;
  let text = type === 'P' ? (isCapture ? FILES[m.fc] : '') : type;
  if (isCapture) text += 'x';
  text += sq(m.tr, m.tc);
  if (m.promo) text += '=' + m.promo;
  return text + suffix;
}

/* ---------------------------- Komputer (AI) ---------------------------- */

/** Nilai posisi dari sudut pandang putih (positif = putih unggul). */
function evaluate(board) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const color = p[0], type = p[1];
      let v = VALUE[type];
      const centre = 7 - (Math.abs(r - 3.5) + Math.abs(c - 3.5));
      if (type === 'N' || type === 'B') v += centre * 5;
      else if (type === 'Q') v += centre;
      else if (type === 'P') v += centre * 3 + (color === 'w' ? 6 - r : r - 1) * 5;
      score += color === 'w' ? v : -v;
    }
  }
  return score;
}

function orderMoves(s, moves) {
  const weight = (m) => {
    const target = s.board[m.tr][m.tc];
    return (target ? VALUE[target[1]] : 0) + (m.promo ? 800 : 0) + (m.ep ? 100 : 0);
  };
  return moves.sort((a, b) => weight(b) - weight(a));
}

function search(s, depth, alpha, beta) {
  if (depth === 0) return evaluate(s.board);
  const moves = legalMoves(s);
  if (moves.length === 0) {
    if (!inCheck(s, s.turn)) return 0;
    return s.turn === 'w' ? -99999 - depth : 99999 + depth;
  }
  orderMoves(s, moves);
  if (s.turn === 'w') {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, search(applyMove(s, m), depth - 1, alpha, beta));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, search(applyMove(s, m), depth - 1, alpha, beta));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

/** Pilih langkah untuk pemain yang sedang giliran. level: 1 (mudah) – 3 (sulit). */
function chooseMove(s, level = 2) {
  const moves = legalMoves(s);
  if (moves.length === 0) return null;
  const sign = s.turn === 'w' ? 1 : -1;
  const noise = level === 1 ? 120 : 0;

  let bestScore = -Infinity;
  let pool = [];
  for (const m of moves) {
    const v = search(applyMove(s, m), level - 1, -Infinity, Infinity);
    const score = sign * v + Math.random() * noise;
    if (score > bestScore + 1e-9) {
      bestScore = score;
      pool = [m];
    } else if (Math.abs(score - bestScore) <= 1e-9) {
      pool.push(m);
    }
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

const Engine = {
  FILES, sq, opp, initialState, legalMoves, applyMove, gameStatus,
  inCheck, findKing, notate, chooseMove, evaluate,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Engine; // Node.js (tes)
} else {
  window.E = Engine; // browser
}
