// Picks how a sweater looks from the words in it: same words, same sweater.
// Yarns: 0 red, 1 yellow, 2 green, 3 cream, 4 cobalt, 5 pink, 6 sky, 7 brown
const INK = { r: 0, y: 1, g: 2, w: 3, k: 4, p: 5, s: 6, b: 7 };
const ART = {
  reindeer: { on: [6, 1, 5], rows: [
    'b..b..........b..b', 'b..b..........b..b', 'bb.b.b......b.b.bb', '.bbb.b......b.bbb.',
    '...bbb......bbb...', '.....bb....bb.....', '.p...bbbbbbbb...p.', '.ppbbbbbbbbbbbbpp.',
    '..pbbbwwbbwwbbbp..', '....bbwkbbkwbb....', '....bbwkbbkwbb....', '.....bbbbbbbb.....',
    '.....bwwrrwwb.....', '.....wwrrrrww.....', '.....wwwrrwww.....', '......wwwwww......'] },
  cat: { on: [5, 6, 0], rows: [
    '..kk..........kk..', '..kkk........kkk..', '..kpkk......kkpk..', '..kppkkkkkkkkppk..',
    '..kkkkkkkkkkkkkk..', '.kkkkkkkkkkkkkkkk.', '.kkyyykkkkkkyyykk.', '.kkywykkkkkkywykk.',
    '.kkyyykkkkkkyyykk.', '.kkkkkkkppkkkkkkk.', 'wwwkkkkkppkkkkkwww', '.kkkkwkkkkkkwkkkk.',
    'wwwkkkwwwwwwkkkwww', '..kkkkkkkkkkkkkk..', '...kkkkkkkkkkkk...', '.....kkkkkkkk.....'] },
  tree: { on: [5, 6, 4], rows: [
    '........yy........', '......yyyyyy......', '........gg........', '.......gggg.......',
    '......ggrggg......', '.....ggggggyg.....', '....ggwggggggg....', '......gggggg......',
    '....gggrggggyg....', '...gggggggwgggg...', '..gygggggrgggggg..', '....gggggggggg....',
    '..ggrggggygggwgg..', '.gggggwggggggrggg.', '.......bbbb.......', '.......bbbb.......'] },
  snowman: { on: [6, 5, 2], rows: [
    '......kkkkkk......', '......kkkkkk......', '......rrrrrr......', '....kkkkkkkkkk....',
    '.....wwwwwwww.....', '.....wkwwwwkw.....', '.....wwwrrwww.....', '.....wwwwwwww.....',
    '....yyyyyyyyyy....', '...wwwyywwwwwww...', 'b.wwwwyywkwwwwww.b', '.bwwwwwwwwwwwwwwb.',
    '..wwwwwwwkwwwwww..', '..wwwwwwwwwwwwww..', '...wwwwwkwwwwww...', '....wwwwwwwwww....'] },
};
// band, name, sleeve, sleeve pattern (two yarns)
const COLOURS = [[2, 3, 5, 4, 1], [4, 1, 0, 2, 3], [0, 3, 6, 5, 4], [1, 4, 2, 0, 3], [5, 4, 1, 4, 0], [3, 0, 4, 0, 6], [7, 1, 6, 0, 1], [6, 7, 2, 5, 1]];
const NAMES = Object.keys(ART);

// 5 by 7 letters, one byte per column, lowest bit at the top
const FONT = Object.fromEntries('0 3E5149453E|1 00427F4000|2 4261514946|3 2141454B31|4 1814127F10|5 2745454539|6 3C4A494930|7 0171090503|8 3649494936|9 064949291E|A 7E1111117E|B 7F49494936|C 3E41414122|D 7F4141221C|E 7F49494941|F 7F09090901|G 3E4149497A|H 7F0808087F|I 00417F4100|J 2040413F01|K 7F08142241|L 7F40404040|M 7F020C027F|N 7F0408107F|O 3E4141413E|P 7F09090906|Q 3E4151215E|R 7F09192946|S 4649494931|T 01017F0101|U 3F4040403F|V 1F2040201F|W 3F4038403F|X 6314081463|Y 0708700807|Z 6151494543|- 0808080808'
  .split('|').map((x) => { const [k, v] = x.split(' '); return [k, v.match(/../g).map((h) => parseInt(h, 16))]; }));

export function styleOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h ^= h >>> 13; h >>>= 0;
  const picture = NAMES[h % 4], art = ART[picture];
  const [band, ink, sleeve, dark, light] = COLOURS[(h >>> 4) % COLOURS.length];
  const panel = art.on[(h >>> 9) % art.on.length];
  // the first answer goes across the chest when these letters can spell it
  const first = text.startsWith('Call me: ') ? text.slice(9).split('\n')[0] : '';
  const plain = first.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const word = [plain, plain.split(' ')[0]].find((w) => w && w.length <= 10 && [...w].every((c) => c === ' ' || FONT[c])) || '';
  const left = Math.floor((64 - (word.length * 6 - 1)) / 2);
  const yarnAt = (c, r) => {
    if (r < 20) {
      if (r === 11 || r === 19) return band;
      if (word) {
        const x = c - left, y = r - 12, col = x >= 0 ? FONT[word[Math.floor(x / 6)]]?.[x % 6] : 0;
        if (col && (col >> y) & 1) return ink;
        const out = x < -2 || x > word.length * 6; // little diamonds either side
        return out && (Math.abs((c % 6) - 3) + Math.abs(y - 3)) === 2 ? light : band;
      }
      const z = Math.abs((c % 12) - 6);
      return y6(r, z) ? ink : band;
    }
    if (r >= 60) { const k = r - 60, x = Math.abs((c % 8) - 3.5); return k < 6 && x < 0.6 + k * 0.6 ? dark : k === 6 ? sleeve : 3; }
    return INK[art.rows[(r - 22) >> 1][(c - 14) >> 1]] ?? panel;
  };
  return { picture, word, yarnAt, sleeve, dark, light, band, ink };
}
const y6 = (r, z) => r - 12 === z || r - 13 === z;
export const pictures = ART;
