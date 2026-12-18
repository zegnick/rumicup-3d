import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ═══════════════════ CONFIG ═══════════════════
const W = 2.7, H = 4, D = 0.55;

const NORMAL_MAP_PATH = 'weird-normal.jpg';
const COLOR_MAP_PATH  = 'evil-color-map.jpg';

const JOKER_IMAGE_PATHS = {
  black:  'joker-black.png',
  blue:   'joker-blue.png',
  red:    'joker-red.png',
  yellow: 'joker-yellow.png',
};

const USE_SAVED_ATLAS         = true;
const SAVED_ATLAS_COLOR_PATH  = 'numbers-atlas-color.png';
const SAVED_ATLAS_NORMAL_PATH = 'numbers-atlas-normal.png';
const AUTO_DOWNLOAD_ATLAS     = false;

const NORMAL_SCALE = new THREE.Vector2(1, 1);
const NUMBER_CENTER_Y    = 0.35;
const NUMBER_CIRCLE_DIAM = 0.55;

const NUMBER_CELL_H = 48;
const NUMBER_CELL_W = 48;
const NUMBER_CELL_DIAM_FRAC = 0.98;

const JOKER_IMAGE_SIZE_PX = 36;
const JOKER_IMAGE_FRAC    = JOKER_IMAGE_SIZE_PX / NUMBER_CELL_H;
const JOKER_EMBOSS        = true;

// ─── Symbolen ───
const SYMBOL_ENABLED   = true;
const SYMBOL_COL       = 14;
const SYMBOL_IMAGE_SIZE_PX = 36;
const SYMBOL_FRAC      = SYMBOL_IMAGE_SIZE_PX / NUMBER_CELL_H;
const SYMBOL_CENTER_Y  = 0.78;
const SYMBOL_PLANE_SIZE = 0.9;
const SYMBOL_EMBOSS    = true;

const SYMBOL_IMAGE_PATHS = {
  black:  null,
  blue:   null,
  red:    null,
  yellow: null,
};

const SYMBOL_BUILTIN_SHAPES = {
  black:  'diamond',
  blue:   'circle',
  red:    'triangle',
  yellow: 'square',
};

const NUMBER_PLANE_SIZE = NUMBER_CIRCLE_DIAM * Math.min(W, H);
const NUMBER_PLANE_Y    = (0.5 - NUMBER_CENTER_Y) * H;
const SYMBOL_PLANE_Y    = (0.5 - SYMBOL_CENTER_Y) * H;

const EMBOSS_STRENGTH = 1.1;
const EMBOSS_BLUR     = 1;

const COLOR_ROWS = ['black', 'blue', 'red', 'yellow'];
const JOKER_COL  = 13;
const ATLAS_COLS = SYMBOL_ENABLED ? 15 : 14;
const ATLAS_ROWS = 4;

const RUMMIKUB_COLORS = {
  black:  '#1a1a1a',
  blue:   '#1a4dff',
  red:    '#d41a1a',
  yellow: '#f0a000',
};

const STACK_Z_STEP  = 0.08;
const STACK_GAP_X   = 0.5;
const STACK_COUNT   = 4;
const STACK_X       = Array.from({ length: STACK_COUNT }, (_, i) => (i - 1.5) * (W + STACK_GAP_X));
const STACK_JITTER_X = 0.15;
const STACK_JITTER_Y = 0.15;

const RACK_SLOTS_PER_ROW = 10;
const RACK_ROW_COUNT     = 3;
const RACK_SLOT_COUNT    = RACK_SLOTS_PER_ROW * RACK_ROW_COUNT;
const RACK_GAP_X         = 0.3;
const RACK_ROW_START_Y   = -6;
const RACK_ROW_SPACING   = H + 0.5;
const RACK_ROW_Y = Array.from(
  { length: RACK_ROW_COUNT },
  (_, i) => RACK_ROW_START_Y - i * RACK_ROW_SPACING
);

const CAMERA_FIT_MULTIPLIER = 1.4;
const ROTATION_ENABLED = false;

const FACE_DOWN_ROT_Y = Math.PI;
const FACE_UP_ROT_Y   = 0;
// ══════════════════════════════════════════════

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer();
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
scene.background = new THREE.Color(0x555);

const originalGeometry = new RoundedBoxGeometry(W, H, D, 4, 0.1);

// ─── UV's scheiden per vlak ───
function createSeparatedUVs(geometry, W, H, D) {
  const geom = geometry.clone();
  const uv = geom.attributes.uv;
  const norm = geom.attributes.normal;
  const pad = 0.02;

  const faceSize = {
    '+Z': { w: W, h: H }, '-Z': { w: W, h: H },
    '+X': { w: D, h: H }, '-X': { w: D, h: H },
    '+Y': { w: W, h: D }, '-Y': { w: W, h: D },
  };
  const row1 = ['+Z', '-Z', '+X', '-X'];
  const row2 = ['+Y', '-Y'];
  const row1W = row1.reduce((s, f) => s + faceSize[f].w, 0) + (row1.length - 1) * pad;
  const row2W = row2.reduce((s, f) => s + faceSize[f].w, 0) + (row2.length - 1) * pad;
  const row1H = Math.max(...row1.map(f => faceSize[f].h));
  const row2H = Math.max(...row2.map(f => faceSize[f].h));
  const totalW = Math.max(row1W, row2W);
  const totalH = row1H + pad + row2H;
  const scale = Math.min(1 / totalW, 1 / totalH);

  const faceOffsets = {};
  let cx = 0;
  for (const f of row2) {
    const yOff = (row2H - faceSize[f].h) / 2;
    faceOffsets[f] = { ox: cx * scale, oy: yOff * scale,
                       sx: faceSize[f].w * scale, sy: faceSize[f].h * scale };
    cx += faceSize[f].w + pad;
  }
  cx = 0;
  const row1Y = row2H + pad;
  for (const f of row1) {
    const yOff = (row1H - faceSize[f].h) / 2;
    faceOffsets[f] = { ox: cx * scale, oy: (row1Y + yOff) * scale,
                       sx: faceSize[f].w * scale, sy: faceSize[f].h * scale };
    cx += faceSize[f].w + pad;
  }

  const newUV = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i += 3) {
    const nxs = norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2);
    const nys = norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2);
    const nzs = norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2);
    const ax = Math.abs(nxs), ay = Math.abs(nys), az = Math.abs(nzs);
    let face;
    if (az >= ax && az >= ay) face = nzs > 0 ? '+Z' : '-Z';
    else if (ax >= ay)        face = nxs > 0 ? '+X' : '-X';
    else                      face = nys > 0 ? '+Y' : '-Y';
    const o = faceOffsets[face];
    for (let j = 0; j < 3; j++) {
      const k = i + j;
      newUV[k * 2]     = o.ox + uv.getX(k) * o.sx;
      newUV[k * 2 + 1] = o.oy + uv.getY(k) * o.sy;
    }
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(newUV, 2));
  return { geometry: geom, faceOffsets };
}

function drawNumberInCell(ctx, text, colorHex, cellW, cellH) {
  const diameter = Math.min(cellW, cellH) * NUMBER_CELL_DIAM_FRAC;
  let fontSize = Math.round(diameter * 0.7);
  ctx.font = `bold ${fontSize}px "Arial Black", Arial, sans-serif`;
  const metrics = ctx.measureText(String(text));
  if (metrics.width > diameter * 0.85) {
    fontSize = Math.round(fontSize * (diameter * 0.85) / metrics.width);
    ctx.font = `bold ${fontSize}px "Arial Black", Arial, sans-serif`;
  }
  ctx.fillStyle = colorHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text), cellW / 2, cellH / 2);
}

function drawJokerInCell(ctx, img, cellW, cellH) {
  const imgAspect = img.width / img.height;
  const cellAspect = cellW / cellH;
  let dw, dh;
  if (imgAspect > cellAspect) {
    dw = cellW * JOKER_IMAGE_FRAC; dh = dw / imgAspect;
  } else {
    dh = cellH * JOKER_IMAGE_FRAC; dw = dh * imgAspect;
  }
  ctx.imageSmoothingEnabled = dw < img.width;
  const dx = Math.round((cellW - dw) / 2);
  const dy = Math.round((cellH - dh) / 2);
  ctx.drawImage(img, dx, dy, Math.round(dw), Math.round(dh));
}

function makeShapeFn(shapeName) {
  return (ctx, w, h, color) => {
    const cx = w / 2, cy = h / 2;
    const s = Math.min(w, h) * SYMBOL_FRAC * 0.45;
    ctx.fillStyle = color;
    switch (shapeName) {
      case 'diamond':
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx, cy + s);
        ctx.lineTo(cx - s, cy);
        ctx.closePath();
        ctx.fill();
        break;
      case 'circle':
        ctx.beginPath();
        ctx.arc(cx, cy, s, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'triangle':
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s * 0.87, cy + s * 0.5);
        ctx.lineTo(cx - s * 0.87, cy + s * 0.5);
        ctx.closePath();
        ctx.fill();
        break;
      case 'square':
        ctx.fillRect(cx - s * 0.85, cy - s * 0.85, s * 1.7, s * 1.7);
        break;
    }
  };
}

function drawSymbolInCell(ctx, symbol, colorHex, cellW, cellH) {
  if (symbol instanceof HTMLImageElement) {
    const imgAspect = symbol.width / symbol.height;
    const cellAspect = cellW / cellH;
    let dw, dh;
    if (imgAspect > cellAspect) {
      dw = cellW * SYMBOL_FRAC; dh = dw / imgAspect;
    } else {
      dh = cellH * SYMBOL_FRAC; dw = dh * imgAspect;
    }
    ctx.imageSmoothingEnabled = dw < symbol.width;
    const dx = Math.round((cellW - dw) / 2);
    const dy = Math.round((cellH - dh) / 2);
    ctx.drawImage(symbol, dx, dy, Math.round(dw), Math.round(dh));
  } else if (typeof symbol === 'function') {
    symbol(ctx, cellW, cellH, colorHex);
  }
}

function drawSymbolSilhouette(ctx, symbol, cellW, cellH) {
  if (symbol instanceof HTMLImageElement) {
    const tmp = document.createElement('canvas');
    tmp.width = cellW; tmp.height = cellH;
    const tctx = tmp.getContext('2d');
    const imgAspect = symbol.width / symbol.height;
    const cellAspect = cellW / cellH;
    let dw, dh;
    if (imgAspect > cellAspect) {
      dw = cellW * SYMBOL_FRAC; dh = dw / imgAspect;
    } else {
      dh = cellH * SYMBOL_FRAC; dw = dh * imgAspect;
    }
    tctx.imageSmoothingEnabled = dw < symbol.width;
    const dx = Math.round((cellW - dw) / 2);
    const dy = Math.round((cellH - dh) / 2);
    tctx.drawImage(symbol, dx, dy, Math.round(dw), Math.round(dh));
    tctx.globalCompositeOperation = 'source-in';
    tctx.fillStyle = '#ffffff';
    tctx.fillRect(0, 0, cellW, cellH);
    ctx.drawImage(tmp, 0, 0);
  } else if (typeof symbol === 'function') {
    symbol(ctx, cellW, cellH, '#ffffff');
  }
}

function buildNumberAtlas(jokerImages, symbolSources) {
  const cellW = NUMBER_CELL_W;
  const cellH = NUMBER_CELL_H;
  const atlasW = ATLAS_COLS * cellW;
  const atlasH = ATLAS_ROWS * cellH;

  const cCanvas = document.createElement('canvas');
  cCanvas.width = atlasW; cCanvas.height = atlasH;
  const cCtx = cCanvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = atlasW; hCanvas.height = atlasH;
  const hCtx = hCanvas.getContext('2d');
  hCtx.fillStyle = '#000';
  hCtx.fillRect(0, 0, atlasW, atlasH);

  const diameter = Math.min(cellW, cellH) * NUMBER_CELL_DIAM_FRAC;
  const blur = EMBOSS_BLUR * diameter / 95;

  const jokerSilhouettes = {};
  if (JOKER_EMBOSS) {
    for (const colorName of COLOR_ROWS) {
      const img = jokerImages[colorName];
      if (!img) continue;
      const sil = document.createElement('canvas');
      sil.width = cellW; sil.height = cellH;
      const sctx = sil.getContext('2d');
      drawJokerInCell(sctx, img, cellW, cellH);
      sctx.globalCompositeOperation = 'source-in';
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(0, 0, cellW, cellH);
      jokerSilhouettes[colorName] = sil;
    }
  }

  for (let row = 0; row < ATLAS_ROWS; row++) {
    const colorName = COLOR_ROWS[row];
    const hex = RUMMIKUB_COLORS[colorName];

    for (let col = 0; col < 13; col++) {
      const number = col + 1;
      const x = col * cellW;
      const y = row * cellH;
      cCtx.save(); cCtx.translate(x, y);
      drawNumberInCell(cCtx, number, hex, cellW, cellH);
      cCtx.restore();
      hCtx.save(); hCtx.translate(x, y);
      hCtx.filter = `blur(${blur}px)`;
      drawNumberInCell(hCtx, number, '#ffffff', cellW, cellH);
      hCtx.restore();
    }

    const jokerImage = jokerImages[colorName];
    if (jokerImage) {
      const jx = JOKER_COL * cellW;
      const jy = row * cellH;
      cCtx.save(); cCtx.translate(jx, jy);
      drawJokerInCell(cCtx, jokerImage, cellW, cellH);
      cCtx.restore();
      const sil = jokerSilhouettes[colorName];
      if (sil) {
        hCtx.save(); hCtx.translate(jx, jy);
        hCtx.filter = `blur(${blur}px)`;
        hCtx.drawImage(sil, 0, 0);
        hCtx.restore();
      }
    }

    if (SYMBOL_ENABLED) {
      const symbol = symbolSources[colorName];
      if (symbol) {
        const sx = SYMBOL_COL * cellW;
        const sy = row * cellH;
        cCtx.save(); cCtx.translate(sx, sy);
        drawSymbolInCell(cCtx, symbol, hex, cellW, cellH);
        cCtx.restore();
        if (SYMBOL_EMBOSS) {
          hCtx.save(); hCtx.translate(sx, sy);
          hCtx.filter = `blur(${blur}px)`;
          drawSymbolSilhouette(hCtx, symbol, cellW, cellH);
          hCtx.restore();
        }
      }
    }
  }

  const hData = hCtx.getImageData(0, 0, atlasW, atlasH);
  const nCanvas = document.createElement('canvas');
  nCanvas.width = atlasW; nCanvas.height = atlasH;
  const nCtx = nCanvas.getContext('2d');
  const outData = nCtx.createImageData(atlasW, atlasH);

  const getH = (px, py) => {
    px = Math.max(0, Math.min(atlasW - 1, px));
    py = Math.max(0, Math.min(atlasH - 1, py));
    return hData.data[(py * atlasW + px) * 4] / 255;
  };

  for (let y = 0; y < atlasH; y++) {
    for (let x = 0; x < atlasW; x++) {
      const i = (y * atlasW + x) * 4;
      const dx = (getH(x+1, y-1) + 2*getH(x+1, y) + getH(x+1, y+1))
               - (getH(x-1, y-1) + 2*getH(x-1, y) + getH(x-1, y+1));
      const dy = (getH(x-1, y+1) + 2*getH(x, y+1) + getH(x+1, y+1))
               - (getH(x-1, y-1) + 2*getH(x, y-1) + getH(x+1, y-1));
      let nx = -dx * EMBOSS_STRENGTH;
      let ny =  dy * EMBOSS_STRENGTH;
      let nz = 1;
      const len = Math.sqrt(nx*nx + ny*ny + nz*nz) || 1;
      nx /= len; ny /= len; nz /= len;
      outData.data[i]     = (nx * 0.5 + 0.5) * 255;
      outData.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      outData.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      outData.data[i + 3] = 255;
    }
  }
  nCtx.putImageData(outData, 0, 0);

  return { colorCanvas: cCanvas, normalCanvas: nCanvas };
}

function downloadCanvas(canvas, filename) {
  canvas.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  });
}

// ═══════════════════ RUMMIKUB REGELS ═══════════════════
function printRules() {
  console.log(`
════════════════════════════════════════════════════════════════
                     RUMMIKUB SPELREGELS
════════════════════════════════════════════════════════════════

DOEL
  Wees de eerste speler die al zijn stenen op tafel legt.

STEENSOORTEN (108 stuks)
  • 4 kleuren: zwart, blauw, rood, geel
  • Nummers 1–13 (elke combinatie 2× = 104 stenen)
  • 4 jokers (1 per kleur, als wildcard)

GELDIGE MELDS
  1. GROEP (set):
     • 3 of 4 stenen met HETZELFDE nummer
     • Verschillende kleuren
     • Voorbeeld: 7-zwart, 7-blauw, 7-rood

  2. REEKS (run):
     • 3 of meer OPEENVOLGENDE nummers
     • Zelfde kleur
     • Voorbeeld: 5-blauw, 6-blauw, 7-blauw, 8-blauw

JOKER-REGELS
  • Joker vervangt elke steen (kleur + nummer)
  • In een groep: vult ontbrekende kleur
  • In een reeks: vult ontbrekend nummer
  • Op tafel moet een joker altijd vervangbaar zijn
    door een echte steen

SPELVERLOOP
  • Elke speler begint met 14 stenen op zijn rack
  • Om de beurt: leg stenen uit je rack op tafel
  • Eerste beurt: som van je eerste meld ≥ 30 punten
  • Eerste meld: alleen eigen stenen, geen aanpassingen
  • Daarna: je mag bestaande melds aanpassen/uitbreiden
  • Aan het eind van je beurt: minstens 1 steen gespeeld

PUNTENTELLING
  • Genummerde stenen: waarde = nummer (1–13)
  • Joker: 30 punten (bij overgebleven stenen aan het eind)

WINNAAR
  • Eerste speler met leeg rack

════════════════════════════════════════════════════════════════
  `);
}

function tilePoints(tile) {
  return tile.atlasCol === JOKER_COL ? 30 : tile.atlasCol + 1;
}

function isValidGroup(tiles) {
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

function isValidRun(tiles) {
  if (tiles.length < 3) return false;
  const nonJokers = tiles.filter(t => t.atlasCol !== JOKER_COL);
  const jokers = tiles.filter(t => t.atlasCol === JOKER_COL);
  if (nonJokers.length === 0) return false;

  const color = nonJokers[0].colorIdx;
  if (!nonJokers.every(t => t.colorIdx === color)) return false;

  const numbers = nonJokers.map(t => t.atlasCol + 1).sort((a, b) => a - b);
  for (let i = 1; i < numbers.length; i++) {
    if (numbers[i] === numbers[i - 1]) return false;
  }

  let gaps = 0;
  for (let i = 1; i < numbers.length; i++) {
    gaps += numbers[i] - numbers[i - 1] - 1;
  }
  const extra = jokers.length - gaps;
  if (extra < 0) return false;

  const min = numbers[0];
  const max = numbers[numbers.length - 1];
  for (let x = 0; x <= extra; x++) {
    const y = extra - x;
    if (min - x >= 1 && max + y <= 13) return true;
  }
  return false;
}

function validateMeld(tiles) {
  const isGroup = isValidGroup(tiles);
  const isRun = isValidRun(tiles);
  return {
    valid: isGroup || isRun,
    type: isGroup ? 'group' : (isRun ? 'run' : null),
    points: tiles.reduce((sum, t) => sum + tilePoints(t), 0),
  };
}
// ══════════════════════════════════════════════════════

// ═══════════════════ SETUP ═══════════════════
const { geometry: separatedGeo } = createSeparatedUVs(originalGeometry, W, H, D);

const loader = new THREE.TextureLoader();
const baseColorTex  = await loader.loadAsync(COLOR_MAP_PATH);
baseColorTex.colorSpace = THREE.SRGBColorSpace;
baseColorTex.flipY = true;

const baseNormalTex = await loader.loadAsync(NORMAL_MAP_PATH);
baseNormalTex.colorSpace = THREE.NoColorSpace;
baseNormalTex.flipY = true;

let numberColorTex, numberNormalTex;

if (USE_SAVED_ATLAS) {
  numberColorTex = await loader.loadAsync(SAVED_ATLAS_COLOR_PATH);
  numberColorTex.colorSpace = THREE.SRGBColorSpace;
  numberColorTex.flipY = true;

  numberNormalTex = await loader.loadAsync(SAVED_ATLAS_NORMAL_PATH);
  numberNormalTex.colorSpace = THREE.NoColorSpace;
  numberNormalTex.flipY = true;
} else {
  const jokerImages = {};
  for (const colorName of COLOR_ROWS) {
    const path = JOKER_IMAGE_PATHS[colorName];
    if (!path) continue;
    const tex = await loader.loadAsync(path);
    jokerImages[colorName] = tex.image;
  }

  const symbolSources = {};
  if (SYMBOL_ENABLED) {
    for (const colorName of COLOR_ROWS) {
      const path = SYMBOL_IMAGE_PATHS[colorName];
      if (path) {
        const tex = await loader.loadAsync(path);
        symbolSources[colorName] = tex.image;
      } else if (SYMBOL_BUILTIN_SHAPES[colorName]) {
        symbolSources[colorName] = makeShapeFn(SYMBOL_BUILTIN_SHAPES[colorName]);
      }
    }
  }

  const { colorCanvas, normalCanvas } = buildNumberAtlas(jokerImages, symbolSources);

  numberColorTex = new THREE.CanvasTexture(colorCanvas);
  numberColorTex.colorSpace = THREE.SRGBColorSpace;
  numberColorTex.flipY = true;

  numberNormalTex = new THREE.CanvasTexture(normalCanvas);
  numberNormalTex.colorSpace = THREE.NoColorSpace;
  numberNormalTex.flipY = true;

  if (AUTO_DOWNLOAD_ATLAS) {
    downloadCanvas(colorCanvas, SAVED_ATLAS_COLOR_PATH);
    downloadCanvas(normalCanvas, SAVED_ATLAS_NORMAL_PATH);
  }
}

// ═══════════════════ RACK-POSITIES ═══════════════════
const RACK_SLOT_SPACING = W + RACK_GAP_X;
const rackSlotPositions = [];
for (let i = 0; i < RACK_SLOT_COUNT; i++) {
  const row = Math.floor(i / RACK_SLOTS_PER_ROW);
  const col = i % RACK_SLOTS_PER_ROW;
  rackSlotPositions.push({
    x: (col - (RACK_SLOTS_PER_ROW - 1) / 2) * RACK_SLOT_SPACING,
    y: RACK_ROW_Y[row],
    z: 0,
  });
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randomJitter() {
  return {
    x: (Math.random() - 0.5) * STACK_JITTER_X,
    y: (Math.random() - 0.5) * STACK_JITTER_Y,
  };
}

// ═══════════════════ STEENDATA ═══════════════════
const allSpecs = [];
for (let colorIdx = 0; colorIdx < 4; colorIdx++) {
  for (let copy = 0; copy < 2; copy++) {
    for (let number = 1; number <= 13; number++) {
      allSpecs.push({ colorIdx, number, isJoker: false });
    }
  }
  allSpecs.push({ colorIdx, number: 0, isJoker: true });
}

shuffleArray(allSpecs);

const TILES_PER_STACK = allSpecs.length / STACK_COUNT;

const tileData = [];
for (let stackIdx = 0; stackIdx < STACK_COUNT; stackIdx++) {
  for (let level = 0; level < TILES_PER_STACK; level++) {
    const spec = allSpecs[stackIdx * TILES_PER_STACK + level];
    const stackZ = level * STACK_Z_STEP;
    const jit = randomJitter();

    tileData.push({
      colorIdx: spec.colorIdx,
      atlasRow: spec.colorIdx,
      atlasCol: spec.isJoker ? JOKER_COL : (spec.number - 1),
      stackIdx,
      stackLevel: level,
      stackPos: { x: STACK_X[stackIdx] + jit.x, y: jit.y, z: stackZ },
      curX: STACK_X[stackIdx] + jit.x,
      curY: jit.y,
      curZ: stackZ,
      curRotY: FACE_DOWN_ROT_Y,
      state: 'stack',
      rackSlot: -1,
      animating: false,
      animStart: 0,
      animFrom: null,
      animTo: null,
      animDuration: 400,
    });
  }
}

const tileCount = tileData.length;

// ═══════════════════ MATERIALEN ═══════════════════
const baseMaterial = new THREE.MeshStandardMaterial({
  map: baseColorTex,
  normalMap: baseNormalTex,
  normalScale: NORMAL_SCALE,
  roughness: 0.5,
  metalness: 0.1,
});

const overlayMaterial = new THREE.MeshStandardMaterial({
  map: numberColorTex,
  normalMap: numberNormalTex,
  normalScale: NORMAL_SCALE,
  transparent: true,
  depthWrite: false,
  roughness: 0.5,
  metalness: 0.1,
});

overlayMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.uAtlasSize = { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) };
  shader.vertexShader = `
    attribute vec2 aAtlasOffset;
    uniform vec2 uAtlasSize;
  ` + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace(
    '#include <uv_vertex>',
    `#include <uv_vertex>
    #ifdef USE_MAP
      vMapUv = aAtlasOffset + uv / uAtlasSize;
    #endif
    #ifdef USE_NORMALMAP
      vNormalMapUv = aAtlasOffset + uv / uAtlasSize;
    #endif
    `
  );
};

// ═══════════════════ INSTANCED MESHES ═══════════════════
const baseMesh = new THREE.InstancedMesh(separatedGeo, baseMaterial, tileCount);

const numberGeometry = new THREE.PlaneGeometry(NUMBER_PLANE_SIZE, NUMBER_PLANE_SIZE);
const numberMesh = new THREE.InstancedMesh(numberGeometry, overlayMaterial, tileCount);

const numberAtlasOffsets = new Float32Array(tileCount * 2);
tileData.forEach((tile, i) => {
  numberAtlasOffsets[i * 2]     = tile.atlasCol / ATLAS_COLS;
  numberAtlasOffsets[i * 2 + 1] = 1 - (tile.atlasRow + 1) / ATLAS_ROWS;
});
numberGeometry.setAttribute(
  'aAtlasOffset',
  new THREE.InstancedBufferAttribute(numberAtlasOffsets, 2)
);

let symbolGeometry = null;
let symbolMesh = null;
let symbolAtlasOffsets = null;

if (SYMBOL_ENABLED) {
  symbolGeometry = new THREE.PlaneGeometry(SYMBOL_PLANE_SIZE, SYMBOL_PLANE_SIZE);
  symbolMesh = new THREE.InstancedMesh(symbolGeometry, overlayMaterial, tileCount);

  symbolAtlasOffsets = new Float32Array(tileCount * 2);
  tileData.forEach((tile, i) => {
    symbolAtlasOffsets[i * 2]     = SYMBOL_COL / ATLAS_COLS;
    symbolAtlasOffsets[i * 2 + 1] = 1 - (tile.atlasRow + 1) / ATLAS_ROWS;
  });
  symbolGeometry.setAttribute(
    'aAtlasOffset',
    new THREE.InstancedBufferAttribute(symbolAtlasOffsets, 2)
  );
  symbolMesh.frustumCulled = false;
}

baseMesh.frustumCulled = false;
numberMesh.frustumCulled = false;

// Handmatige bounding sphere zodat raycast alle posities dekt (ook rack)
baseMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -8, 0), 30);

scene.add(baseMesh);
scene.add(numberMesh);
if (symbolMesh) scene.add(symbolMesh);

// ═══════════════════ CAMERA AUTO-FIT ═══════════════════
const bbox = new THREE.Box3();
for (let stackIdx = 0; stackIdx < STACK_COUNT; stackIdx++) {
  const x = STACK_X[stackIdx];
  const maxZ = (TILES_PER_STACK - 1) * STACK_Z_STEP + D / 2;
  bbox.expandByPoint(new THREE.Vector3(x - W / 2, -H / 2 - STACK_JITTER_Y, -D / 2));
  bbox.expandByPoint(new THREE.Vector3(x + W / 2, H / 2 + STACK_JITTER_Y, maxZ));
}
for (const pos of rackSlotPositions) {
  bbox.expandByPoint(new THREE.Vector3(pos.x - W / 2, pos.y - H / 2, -D / 2));
  bbox.expandByPoint(new THREE.Vector3(pos.x + W / 2, pos.y + H / 2, D / 2));
}

const size = bbox.getSize(new THREE.Vector3());
const center = bbox.getCenter(new THREE.Vector3());
const fovRad = THREE.MathUtils.degToRad(camera.fov);
const fitH = size.y / (2 * Math.tan(fovRad / 2));
const fitW = size.x / (2 * Math.tan(fovRad / 2)) / camera.aspect;
const distance = Math.max(fitH, fitW) * CAMERA_FIT_MULTIPLIER;
camera.position.set(center.x, center.y, center.z + distance);
camera.lookAt(center);

// ═══════════════════ LICHT ═══════════════════
const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
dirLight.position.set(5, 10, 7);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0xffffff, 0.4));

// ═══════════════════ RACK-BEHEER ═══════════════════
const rackOccupant = new Array(RACK_SLOT_COUNT).fill(null);

function findNextEmptyRackSlot() {
  for (let i = 0; i < RACK_SLOT_COUNT; i++) {
    if (rackOccupant[i] === null) return i;
  }
  return -1;
}

function takeFromStack(tileIndex, rackSlot) {
  const tile = tileData[tileIndex];
  const target = rackSlotPositions[rackSlot];
  tile.state = 'rack';
  tile.rackSlot = rackSlot;
  rackOccupant[rackSlot] = tileIndex;
  tile.animating = true;
  tile.animStart = performance.now();
  tile.animFrom = { x: tile.curX, y: tile.curY, z: tile.curZ, rotY: tile.curRotY };
  tile.animTo   = { x: target.x, y: target.y, z: target.z, rotY: FACE_UP_ROT_Y };
}

function returnToStack(tileIndex) {
  const tile = tileData[tileIndex];
  rackOccupant[tile.rackSlot] = null;
  tile.state = 'stack';
  tile.rackSlot = -1;
  tile.animating = true;
  tile.animStart = performance.now();
  tile.animFrom = { x: tile.curX, y: tile.curY, z: tile.curZ, rotY: tile.curRotY };
  tile.animTo   = { x: tile.stackPos.x, y: tile.stackPos.y, z: tile.stackPos.z, rotY: FACE_DOWN_ROT_Y };
}

// ═══════════════════ HUD ═══════════════════
const hud = document.createElement('div');
hud.style.cssText = 'position:fixed;top:10px;left:10px;color:#fff;font-family:sans-serif;font-size:14px;z-index:999;background:rgba(0,0,0,0.5);padding:6px 10px;border-radius:4px;';
document.body.appendChild(hud);

function updateHUD(lastPick) {
  const count = rackOccupant.filter(x => x !== null).length;
  let text = `Rack: ${count}/${RACK_SLOT_COUNT}`;
  if (lastPick) text += ` · Last: ${lastPick}`;
  hud.textContent = text;
}
updateHUD();

// ═══════════════════ RESET ═══════════════════
function resetAndReshuffle() {
  shuffleArray(allSpecs);

  for (let i = 0; i < tileCount; i++) {
    const tile = tileData[i];
    const spec = allSpecs[i];

    tile.colorIdx = spec.colorIdx;
    tile.atlasRow = spec.colorIdx;
    tile.atlasCol = spec.isJoker ? JOKER_COL : (spec.number - 1);

    const stackIdx = Math.floor(i / TILES_PER_STACK);
    const level = i % TILES_PER_STACK;
    const stackZ = level * STACK_Z_STEP;
    const jit = randomJitter();

    tile.stackIdx = stackIdx;
    tile.stackLevel = level;
    tile.stackPos = { x: STACK_X[stackIdx] + jit.x, y: jit.y, z: stackZ };

    tile.curX = tile.stackPos.x;
    tile.curY = tile.stackPos.y;
    tile.curZ = tile.stackPos.z;
    tile.curRotY = FACE_DOWN_ROT_Y;
    tile.animating = false;
    tile.state = 'stack';
    tile.rackSlot = -1;

    numberAtlasOffsets[i * 2]     = tile.atlasCol / ATLAS_COLS;
    numberAtlasOffsets[i * 2 + 1] = 1 - (tile.atlasRow + 1) / ATLAS_ROWS;

    if (SYMBOL_ENABLED && symbolAtlasOffsets) {
      symbolAtlasOffsets[i * 2]     = SYMBOL_COL / ATLAS_COLS;
      symbolAtlasOffsets[i * 2 + 1] = 1 - (tile.atlasRow + 1) / ATLAS_ROWS;
    }
  }

  rackOccupant.fill(null);
  numberGeometry.attributes.aAtlasOffset.needsUpdate = true;
  if (SYMBOL_ENABLED && symbolGeometry) {
    symbolGeometry.attributes.aAtlasOffset.needsUpdate = true;
  }

  updateHUD();
}

const resetBtn = document.createElement('button');
resetBtn.textContent = 'Reset';
resetBtn.style.cssText = 'position:fixed;top:10px;right:10px;padding:8px 16px;z-index:999;font-size:14px;cursor:pointer;';
document.body.appendChild(resetBtn);
resetBtn.addEventListener('click', resetAndReshuffle);

// ═══════════════════ KLIK-DETECTIE ═══════════════════
const raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener('pointerdown', (e) => {
  const rect = renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);

  const hits = raycaster.intersectObject(baseMesh);
  if (hits.length === 0) return;

  const id = hits[0].instanceId;
  const tile = tileData[id];
  if (tile.animating) return;

  if (tile.state === 'stack') {
    const slot = findNextEmptyRackSlot();
    if (slot === -1) return;
    takeFromStack(id, slot);

    const colorName = COLOR_ROWS[tile.atlasRow];
    const value = tile.atlasCol === JOKER_COL ? 'JOKER' : (tile.atlasCol + 1);
    updateHUD(`${colorName} ${value}`);
  } else if (tile.state === 'rack') {
    returnToStack(id);
    updateHUD();
  }
});

// ═══════════════════ ANIMATIE-LOOP ═══════════════════
const dummy = new THREE.Object3D();

renderer.setAnimationLoop(() => {
  const now = performance.now();
  const angle = ROTATION_ENABLED ? (now / 2000) : 0;
  const offsetZ = D / 2 + 0.01;

  for (let i = 0; i < tileCount; i++) {
    const tile = tileData[i];

    if (tile.animating) {
      const elapsed = now - tile.animStart;
      const t = Math.min(1, elapsed / tile.animDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      tile.curX = tile.animFrom.x + (tile.animTo.x - tile.animFrom.x) * eased;
      tile.curY = tile.animFrom.y + (tile.animTo.y - tile.animFrom.y) * eased;
      tile.curZ = tile.animFrom.z + (tile.animTo.z - tile.animFrom.z) * eased;
      tile.curRotY = tile.animFrom.rotY + (tile.animTo.rotY - tile.animFrom.rotY) * eased;

      if (t >= 1) {
        tile.animating = false;
        tile.curX = tile.animTo.x;
        tile.curY = tile.animTo.y;
        tile.curZ = tile.animTo.z;
        tile.curRotY = tile.animTo.rotY;
      }
    }

    const totalRotY = tile.curRotY + angle;
    const sinR = Math.sin(totalRotY);
    const cosR = Math.cos(totalRotY);

    dummy.position.set(tile.curX, tile.curY, tile.curZ);
    dummy.rotation.set(0, totalRotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    baseMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(
      tile.curX + offsetZ * sinR,
      tile.curY + NUMBER_PLANE_Y,
      tile.curZ + offsetZ * cosR
    );
    dummy.rotation.set(0, totalRotY, 0);
    dummy.updateMatrix();
    numberMesh.setMatrixAt(i, dummy.matrix);

    if (symbolMesh) {
      dummy.position.set(
        tile.curX + offsetZ * sinR,
        tile.curY + SYMBOL_PLANE_Y,
        tile.curZ + offsetZ * cosR
      );
      dummy.rotation.set(0, totalRotY, 0);
      dummy.updateMatrix();
      symbolMesh.setMatrixAt(i, dummy.matrix);
    }
  }

  baseMesh.instanceMatrix.needsUpdate = true;
  numberMesh.instanceMatrix.needsUpdate = true;
  if (symbolMesh) symbolMesh.instanceMatrix.needsUpdate = true;

  renderer.render(scene, camera);
});

// ═══════════════════ START ═══════════════════
printRules();