import { JOKER_COL } from './config.js';

// ═══════════════════ RUMMIKUB REGELS ═══════════════════
export function printRules() {
  console.log(`
════════════════════════════════════════════════════════════════
                     RUMMIKUB SPELREGELS
════════════════════════════════════════════════════════════════
DOEL: wees de eerste speler die al zijn stenen op tafel legt.
STENEN: 108 (4 kleuren × 13 nummers × 2 + 4 jokers)
MELDS:
  • GROEP: 3–4 stenen, zelfde nummer, verschillende kleuren
  • REEKS: 3+ opeenvolgend, zelfde kleur
JOKER: wildcard, altijd vervangbaar door echte steen
START: 14 stenen per speler; eerste meld ≥ 30 punten
PUNTEN: nummer = waarde, joker = 30
════════════════════════════════════════════════════════════════
  `);
}

export function tilePoints(tile) {
  return tile.atlasCol === JOKER_COL ? 30 : tile.atlasCol + 1;
}

export function isValidGroup(tiles) {
  if (tiles.length < 3 || tiles.length > 4) return false;
  const nonJokers = tiles.filter(t => t.atlasCol !== JOKER_COL);
  if (nonJokers.length === 0) return false;
  const number = nonJokers[0].atlasCol + 1;
  const usedColors = new Set();
  for (const t of nonJokers) {
    if (t.atlasCol + 1 !== number) return false;
    if (usedColors.has(t.colorIdx)) return false;
    usedColors.add(t.colorIdx);
  }
  return true;
}

// tiles staan in de volgorde zoals ze op het bord liggen (links naar rechts)
export function isValidRun(tiles) {
  if (tiles.length < 3) return false;
  const first = tiles.findIndex(t => t.atlasCol !== JOKER_COL);
  if (first < 0) return false;

  const color = tiles[first].colorIdx;
  const start = tiles[first].atlasCol + 1 - first;  // waarde van de meest linkse plek
  if (start < 1 || start + tiles.length - 1 > 13) return false;

  return tiles.every((t, i) =>
    t.atlasCol === JOKER_COL || (t.colorIdx === color && t.atlasCol + 1 === start + i));
}

export function validateMeld(tiles) {
  const isGroup = isValidGroup(tiles);
  const isRun = isValidRun(tiles);
  return {
    valid: isGroup || isRun,
    type: isGroup ? 'group' : (isRun ? 'run' : null),
    points: tiles.reduce((sum, t) => sum + tilePoints(t), 0),
  };
}

export const OPENING_POINTS = 30;

// sets: lijst van aaneengesloten rijtjes op het bord
export function checkTurn(sets, opened) {
  const results = sets.map(tiles => ({ tiles, ...validateMeld(tiles) }));
  const newTiles = sets.flat().filter(t => t.committed === null);
  const openingPoints = results
    .filter(r => r.valid && r.tiles.every(t => t.committed === null))
    .reduce((sum, r) => sum + r.points, 0);

  let error = null;
  if (newTiles.length === 0) error = 'Leg eerst een steen uit je rek op het bord';
  else if (!opened && newTiles.some(t => t.atlasCol === JOKER_COL)) {
    error = 'Je eerste zet mag geen joker bevatten';
  }
  else if (results.some(r => !r.valid)) error = 'Niet elk rijtje is geldig';
  else if (!opened && openingPoints < OPENING_POINTS) {
    error = `Eerste keer minstens ${OPENING_POINTS} punten (nu ${openingPoints})`;
  }
  return { results, error };
}