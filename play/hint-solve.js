/* Hint solver for Play the Hand.
   For the player whose turn it is, works out how many tricks each legal card is worth, assuming double-dummy play
   (everyone can see all four hands). Uses Bo Haglund and Soren Hein's DDS, compiled to WebAssembly by the bridge-dds
   project (vendor/dds.js, Apache-2.0 licence, see vendor/LICENSE-dds.txt). Nothing is sent anywhere: it all runs in the browser.

   makeSolver(module) returns solve(position), where position is
     { trump: 'S' | 'H' | 'D' | 'C' | 'NT',
       first: 'N' | 'E' | 'S' | 'W',          the seat that led to the current trick (or leads next, if the trick is empty)
       trick: ['HK', 'H3'],                     cards already played to the current trick, in order (0 to 3 cards)
       remain: 'N:AKQ.J2.T98.7654 ...' }       cards still held, in PBN form, starting with North
   and the result is { 'SK': 9, 'SQ': 9, 'H2': 8, ... }: for every legal card, the tricks the side to play
   takes from the start of the current trick to the end of the hand. */
const SU = 'SHDC';           /* DDS suit numbers: 0 spades, 1 hearts, 2 diamonds, 3 clubs, 4 no trumps */
const RK = '23456789TJQKA';  /* DDS rank numbers run from 2 to 14 (ace) */

export function makeSolver(m) {
  m.ccall('SetMaxThreads', null, ['number'], [0]);
  return function solve(p) {
    /* Memory layout of DDS's dealPBN (112 bytes) and futureTricks (216 bytes) structures. */
    const deal = m._malloc(112), fut = m._malloc(216);
    try {
      m.setValue(deal, p.trump === 'NT' ? 4 : SU.indexOf(p.trump), 'i32');
      m.setValue(deal + 4, 'NESW'.indexOf(p.first), 'i32');
      for (let i = 0; i < 3; i++) {
        const c = p.trick[i];
        m.setValue(deal + 8 + 4 * i, c ? SU.indexOf(c.charAt(0)) : 0, 'i32');
        m.setValue(deal + 20 + 4 * i, c ? RK.indexOf(c.charAt(1)) + 2 : 0, 'i32');
      }
      m.stringToUTF8(p.remain, deal + 32, 80);
      /* target -1 and solutions 3: score every legal card. */
      const rc = m.ccall('SolveBoardPBN', 'number', ['number', 'number', 'number', 'number', 'number', 'number'], [deal, -1, 3, 1, fut, 0]);
      if (rc !== 1) throw new Error('The solver reported error ' + rc);
      const n = m.getValue(fut + 4, 'i32'), out = {};
      for (let i = 0; i < n; i++) {
        const s = m.getValue(fut + 8 + 4 * i, 'i32'), r = m.getValue(fut + 60 + 4 * i, 'i32');
        const eq = m.getValue(fut + 112 + 4 * i, 'i32'), sc = m.getValue(fut + 164 + 4 * i, 'i32');
        out[SU[s] + RK[r - 2]] = sc;
        /* DDS lists touching cards once (e.g. the 8 standing for the 8 and 7); "equals" names the others. */
        for (let b = 2; b <= 14; b++) if (eq & (1 << b)) out[SU[s] + RK[b - 2]] = sc;
      }
      return out;
    } finally { m._free(deal); m._free(fut); }
  };
}
