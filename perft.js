'use strict';

/*
 * Tes perft: menghitung jumlah posisi yang bisa dicapai pada kedalaman tertentu
 * dan membandingkannya dengan angka referensi yang sudah diketahui.
 * Jalankan:  node tests/perft.js
 */

const E = require('../engine.js');

function fromFen(fen) {
  const [placement, turn, castling, ep] = fen.split(' ');
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  placement.split('/').forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) c += Number(ch);
      else {
        board[r][c++] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase();
      }
    }
  });
  return {
    board,
    turn,
    castling: {
      wK: castling.includes('K'), wQ: castling.includes('Q'),
      bK: castling.includes('k'), bQ: castling.includes('q'),
    },
    ep: ep && ep !== '-' ? { r: 8 - Number(ep[1]), c: E.FILES.indexOf(ep[0]) } : null,
    halfmove: 0,
  };
}

function perft(s, depth) {
  const moves = E.legalMoves(s);
  if (depth === 1) return moves.length;
  let total = 0;
  for (const m of moves) total += perft(E.applyMove(s, m), depth - 1);
  return total;
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
const cases = [
  ['Posisi awal', START, [20, 400, 8902, 197281]],
  ['Kiwipete (rokade, en passant, promosi)', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', [48, 2039, 97862]],
  ['Posisi 3 (en passant & skak)', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', [14, 191, 2812, 43238]],
  ['Posisi 4 (promosi)', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -', [6, 264, 9467]],
];

let failed = false;
for (const [name, fen, expected] of cases) {
  const state = name === 'Posisi awal' ? E.initialState() : fromFen(fen);
  expected.forEach((want, i) => {
    const got = perft(state, i + 1);
    const ok = got === want;
    if (!ok) failed = true;
    console.log(`${ok ? 'OK  ' : 'GAGAL'} ${name} kedalaman ${i + 1}: ${got} (seharusnya ${want})`);
  });
}
process.exit(failed ? 1 : 0);
