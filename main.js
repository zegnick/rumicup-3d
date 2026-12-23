import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createRack } from './rack.js';
import { createBoard } from './board.js';
import { checkTurn, printRules } from './rules.js';
import { W, H, D, NORMAL_MAP_PATH, COLOR_MAP_PATH, JOKER_IMAGE_PATHS, USE_SAVED_ATLAS, SAVED_ATLAS_COLOR_PATH, SAVED_ATLAS_NORMAL_PATH, AUTO_DOWNLOAD_ATLAS, NORMAL_SCALE, SYMBOL_ENABLED, SYMBOL_COL, SYMBOL_PLANE_SIZE, SYMBOL_IMAGE_PATHS, SYMBOL_BUILTIN_SHAPES, NUMBER_PLANE_SIZE, NUMBER_PLANE_Y, SYMBOL_PLANE_Y, COLOR_ROWS, JOKER_COL, ATLAS_COLS, ATLAS_ROWS, OVERLAY_ROUGHNESS, OVERLAY_METALNESS, OVERLAY_ENVMAP_INTENSITY, ENV_BLUR, CAMERA_FOV, CAMERA_ELEVATION, CAMERA_FIT_MULT, TABLE_COLOR, TABLE_SIZE, TABLE_Y, STACK_ROT_Z, STACK_Z_STEP, STACK_COUNT, STACK_JITTER_X, STACK_JITTER_Y, STACK_CELL_W, STACK_CELL_H, STACK_X, STACK_Y, RACK_BASE_COLS, RACK_ROW_COUNT, RACK_GAP_X, RACK_CENTER_X, RACK_TILT_X, RACK_BASE_Y, RACK_BASE_Z, ROTATION_ENABLED, FACE_DOWN_ROT_Y, FACE_UP_ROT_Y } from './config.js';
import { makeShapeFn, buildNumberAtlas, downloadCanvas } from './atlas.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CAMERA_FOV, innerWidth / innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);
scene.background = new THREE.Color(0x222222);

// ═══════════════════ ENVIRONMENT MAP ═══════════════════
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), ENV_BLUR);
pmrem.dispose();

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

const tileCount = allSpecs.length;

const stackSizes = Array.from({ length: STACK_COUNT }, (_, s) => {
  const base = Math.floor(tileCount / STACK_COUNT);
  const extra = tileCount % STACK_COUNT;
  return base + (s < extra ? 1 : 0);
});

const indexToStack = new Array(tileCount);
const indexToLevel = new Array(tileCount);
{
  let idx = 0;
  for (let s = 0; s < STACK_COUNT; s++) {
    for (let l = 0; l < stackSizes[s]; l++) {
      indexToStack[idx] = s;
      indexToLevel[idx] = l;
      idx++;
    }
  }
}

const tileData = [];
for (let i = 0; i < tileCount; i++) {
  const spec = allSpecs[i];
  const stackIdx = indexToStack[i];
  const level = indexToLevel[i];
  const stackZ = level * STACK_Z_STEP;
  const jit = randomJitter();

  tileData.push({
    colorIdx: spec.colorIdx,
    atlasRow: spec.colorIdx,
    atlasCol: spec.isJoker ? JOKER_COL : (spec.number - 1),
    stackIdx,
    stackLevel: level,
    stackPos: {
      x: STACK_X[stackIdx] + jit.x,
      y: STACK_Y[stackIdx] + jit.y,
      z: stackZ,
    },
    curX: STACK_X[stackIdx] + jit.x,
    curY: STACK_Y[stackIdx] + jit.y,
    curZ: stackZ,
    curRotX: 0,
    curRotY: FACE_DOWN_ROT_Y,
    curRotZ: STACK_ROT_Z,
    state: 'stack',
    rackSlot: -1,
    cell: null,       // vakje op het bord
    committed: null,  // vakje aan het begin van de beurt (null = uit rek)
    animating: false,
    animStart: 0,
    animFrom: null,
    animTo: null,
    animDuration: 400,
  });
}

// ═══════════════════ MATERIALEN ═══════════════════
const baseMaterial = new THREE.MeshStandardMaterial({
  map: baseColorTex,
  normalMap: baseNormalTex,
  normalScale: NORMAL_SCALE,
  roughness: 0.55,
  metalness: 0.05,
});

const overlayMaterial = new THREE.MeshStandardMaterial({
  map: numberColorTex,
  normalMap: numberNormalTex,
  normalScale: NORMAL_SCALE,
  transparent: true,
  depthWrite: false,
  roughness: OVERLAY_ROUGHNESS,
  metalness: OVERLAY_METALNESS,
  envMap: envRT.texture,
  envMapIntensity: OVERLAY_ENVMAP_INTENSITY,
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

// ═══════════════════ TAFEL + RACK ═══════════════════
const tableGroup = new THREE.Group();
tableGroup.rotation.x = -Math.PI / 2;
scene.add(tableGroup);

const tableMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(TABLE_SIZE, TABLE_SIZE),
  new THREE.MeshStandardMaterial({ color: TABLE_COLOR, roughness: 0.95, metalness: 0 })
);
tableMesh.rotation.x = -Math.PI / 2;
tableMesh.position.y = TABLE_Y;
scene.add(tableMesh);

// ─── Rack-structuur ───
const rack = createRack({
  tileW: W, tileH: H, tileD: D,
  gapX: RACK_GAP_X,
  rows: RACK_ROW_COUNT,
  tilt: RACK_TILT_X,
  centerX: RACK_CENTER_X,
  baseY: RACK_BASE_Y,
  baseZ: RACK_BASE_Z,
  tableZ: TABLE_Y,
});
rack.setColumns(RACK_BASE_COLS);
tableGroup.add(rack.group);

const board = createBoard();
tableGroup.add(board.group);

let selection = [];   // indexen van de gekozen stenen, van links naar rechts
let opened = false;   // eerste meld gedaan?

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

tableGroup.add(baseMesh);
tableGroup.add(numberMesh);
if (symbolMesh) tableGroup.add(symbolMesh);

// ═══════════════════ RACK STATE ═══════════════════
const rackTiles = [];

function getRackColumns() {
  return Math.max(RACK_BASE_COLS, Math.ceil(rackTiles.length / RACK_ROW_COUNT));
}

function updateRackWidth() {
  rack.setColumns(getRackColumns());
}

function getRackTileTargetPos(tileIdx) {
  const slot = rackTiles.indexOf(tileIdx);
  if (slot < 0) return null;
  const row = slot % RACK_ROW_COUNT;
  const col = Math.floor(slot / RACK_ROW_COUNT);
  return {
    ...rack.getSlotPosition(col, row),
    z: rack.getSlotPosition(col, row).z + (selection.includes(tileIdx) ? 1 : 0),
    rotX: RACK_TILT_X,
    rotY: FACE_UP_ROT_Y,
    rotZ: 0,
  };
}

function moveTile(tile, target) {
  tile.animating = true;
  tile.animStart = performance.now();
  tile.animFrom = {
    x: tile.curX, y: tile.curY, z: tile.curZ,
    rotX: tile.curRotX, rotY: tile.curRotY, rotZ: tile.curRotZ,
  };
  tile.animTo = target;
}

// Zet alle stenen in rek en op het bord op hun plek
function relayout() {
  updateRackWidth();
  for (const idx of rackTiles) moveTile(tileData[idx], getRackTileTargetPos(idx));
  tileData.forEach((tile, idx) => {
    if (tile.state !== 'board') return;
    const pos = board.getCellPosition(tile.cell);
    if (selection.includes(idx)) pos.z += 1;
    moveTile(tile, { ...pos, rotX: 0, rotY: FACE_UP_ROT_Y, rotZ: 0 });
  });
  board.showResults(checkTurn(board.getSets(tileData), opened).results);
}

function takeFromStack(tileIdx) {
  const tile = tileData[tileIdx];
  if (tile.state !== 'stack') return;
  rackTiles.push(tileIdx);
  tile.state = 'rack';
  tile.rackSlot = rackTiles.length - 1;
  relayout();
  refitCamera();
}

// ═══════════════════ SPEELBORD ═══════════════════
// Legt de selectie op een rij, beginnend bij dit vakje
function placeSelection(start) {
  const cells = selection.map((_, i) => start + i);
  const sameRow = cells.every(c => board.getRow(c) === board.getRow(start));
  const occupied = tileData.some((t, idx) =>
    t.state === 'board' && !selection.includes(idx) && cells.includes(t.cell));
  if (!sameRow || occupied) return false;

  selection.forEach((idx, i) => {
    const slot = rackTiles.indexOf(idx);
    if (slot >= 0) rackTiles.splice(slot, 1);
    tileData[idx].state = 'board';
    tileData[idx].cell = cells[i];
  });
  selection = [];
  return true;
}

// Deze steen plus alles wat er rechts van ligt
function getTilesFrom(id) {
  const tile = tileData[id];
  if (tile.state === 'rack') {
    const slot = rackTiles.indexOf(id);
    return rackTiles.filter((_, i) => i >= slot && (i - slot) % RACK_ROW_COUNT === 0);
  }
  const ids = [id];
  let cell = tile.cell + 1;
  while (board.getRow(cell) === board.getRow(tile.cell)) {
    const next = tileData.findIndex(t => t.state === 'board' && t.cell === cell);
    if (next < 0) break;
    ids.push(next);
    cell++;
  }
  return ids;
}

// Geeft alle gekozen stenen van deze beurt terug aan het rek
function returnSelection() {
  for (const idx of selection) {
    const tile = tileData[idx];
    if (tile.state === 'board' && tile.committed === null) returnToRack(idx);
  }
  selection = [];
}

// Alleen stenen die je deze beurt legde mogen terug
function returnToRack(idx) {
  const tile = tileData[idx];
  tile.state = 'rack';
  tile.cell = null;
  rackTiles.push(idx);
}

function undoTurn() {
  selection = [];
  tileData.forEach((tile, idx) => {
    if (tile.state !== 'board') return;
    if (tile.committed === null) returnToRack(idx);
    else tile.cell = tile.committed;
  });
  relayout();
  refitCamera();
  updateHUD('beurt ongedaan gemaakt');
}

function confirmTurn() {
  const { error } = checkTurn(board.getSets(tileData), opened);
  if (error) return updateHUD(error);
  selection = [];
  opened = true;
  for (const tile of tileData) {
    if (tile.state === 'board') tile.committed = tile.cell;
  }
  relayout();
  updateHUD(rackTiles.length === 0 ? 'Uit! Je hebt gewonnen' : 'Beurt bevestigd');
}

// ═══════════════════ CAMERA AUTO-FIT ═══════════════════
function refitCamera() {
  const gameBox = new THREE.Box3();
  const r = Math.max(W, H, D) / 2;

  for (const tile of tileData) {
    gameBox.expandByPoint(new THREE.Vector3(tile.curX - r, tile.curY - r, tile.curZ - r));
    gameBox.expandByPoint(new THREE.Vector3(tile.curX + r, tile.curY + r, tile.curZ + r));
  }

  gameBox.union(rack.getBounds());
  gameBox.union(board.getBounds());

  const maxStackY = Math.max(...stackSizes) * STACK_Z_STEP;
  for (let s = 0; s < STACK_COUNT; s++) {
    const sx = STACK_X[s], sy = STACK_Y[s];
    gameBox.expandByPoint(new THREE.Vector3(sx - STACK_CELL_W / 2, sy - STACK_CELL_H / 2, 0));
    gameBox.expandByPoint(new THREE.Vector3(sx + STACK_CELL_W / 2, sy + STACK_CELL_H / 2, maxStackY + D));
  }

  // Camera zo plaatsen dat elk hoekpunt van rack en stapels in beeld is.
  // Dit houdt rekening met perspectief: wat vooraan staat lijkt groter.
  const stackBox = new THREE.Box3();
  for (let n = 0; n < STACK_COUNT; n++) {
    stackBox.expandByPoint(new THREE.Vector3(STACK_X[n] - STACK_CELL_W / 2, STACK_Y[n] - STACK_CELL_H / 2, 0));
    stackBox.expandByPoint(new THREE.Vector3(STACK_X[n] + STACK_CELL_W / 2, STACK_Y[n] + STACK_CELL_H / 2, maxStackY + D));
  }

  const elev = THREE.MathUtils.degToRad(CAMERA_ELEVATION);
  const back = new THREE.Vector3(0, Math.sin(elev), Math.cos(elev));  // van doel naar camera
  const up = new THREE.Vector3(0, Math.cos(elev), -Math.sin(elev));
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / CAMERA_FIT_MULT;
  const tanH = tanV * camera.aspect;

  let right = -Infinity, left = -Infinity, top = -Infinity, bottom = -Infinity;
  for (const box of [rack.getBounds(), stackBox, board.getBounds()]) {
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          const p = new THREE.Vector3(x, z, -y);  // tafel -> wereld
          const near = p.dot(back);
          right  = Math.max(right,   p.x + near * tanH);
          left   = Math.max(left,   -p.x + near * tanH);
          top    = Math.max(top,     p.dot(up) + near * tanV);
          bottom = Math.max(bottom, -p.dot(up) + near * tanV);
        }
      }
    }
  }

  const distance = Math.max((right + left) / (2 * tanH), (top + bottom) / (2 * tanV));
  const target = new THREE.Vector3((right - left) / 2, 0, 0)
    .addScaledVector(up, (top - bottom) / 2);

  camera.position.copy(target).addScaledVector(back, distance);
  camera.lookAt(target);

  const gameSize = gameBox.getSize(new THREE.Vector3());
  const gameCenter = gameBox.getCenter(new THREE.Vector3());
  baseMesh.boundingSphere = new THREE.Sphere(gameCenter, gameSize.length() * 0.6);
}

// ═══════════════════ LICHT ═══════════════════
const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
dirLight.position.set(5, 15, 7);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0xffffff, 0.5));

// ═══════════════════ HUD ═══════════════════
const hud = document.createElement('div');
hud.style.cssText = 'position:fixed;top:10px;left:10px;color:#fff;font-family:sans-serif;font-size:14px;z-index:999;background:rgba(0,0,0,0.5);padding:6px 10px;border-radius:4px;';
document.body.appendChild(hud);

function updateHUD(lastPick) {
  const count = rackTiles.length;
  const cols = getRackColumns();
  let text = `Rack: ${count} (${cols}×2)`;
  if (lastPick) text += ` · ${lastPick}`;
  hud.textContent = text;
}
updateHUD();

// ═══════════════════ RESET ═══════════════════
function resetAndReshuffle() {
  shuffleArray(allSpecs);
  rackTiles.length = 0;
  selection = [];
  opened = false;

  for (let i = 0; i < tileCount; i++) {
    const tile = tileData[i];
    const spec = allSpecs[i];

    tile.colorIdx = spec.colorIdx;
    tile.atlasRow = spec.colorIdx;
    tile.atlasCol = spec.isJoker ? JOKER_COL : (spec.number - 1);

    const stackIdx = indexToStack[i];
    const level = indexToLevel[i];
    const stackZ = level * STACK_Z_STEP;
    const jit = randomJitter();

    tile.stackIdx = stackIdx;
    tile.stackLevel = level;
    tile.stackPos = {
      x: STACK_X[stackIdx] + jit.x,
      y: STACK_Y[stackIdx] + jit.y,
      z: stackZ,
    };

    tile.curX = tile.stackPos.x;
    tile.curY = tile.stackPos.y;
    tile.curZ = tile.stackPos.z;
    tile.curRotX = 0;
    tile.curRotY = FACE_DOWN_ROT_Y;
    tile.curRotZ = STACK_ROT_Z;
    tile.animating = false;
    tile.state = 'stack';
    tile.rackSlot = -1;
    tile.cell = null;
    tile.committed = null;

    numberAtlasOffsets[i * 2]     = tile.atlasCol / ATLAS_COLS;
    numberAtlasOffsets[i * 2 + 1] = 1 - (tile.atlasRow + 1) / ATLAS_ROWS;

    if (SYMBOL_ENABLED && symbolAtlasOffsets) {
      symbolAtlasOffsets[i * 2]     = SYMBOL_COL / ATLAS_COLS;
      symbolAtlasOffsets[i * 2 + 1] = 1 - (tile.atlasRow + 1) / ATLAS_ROWS;
    }
  }

  numberGeometry.attributes.aAtlasOffset.needsUpdate = true;
  if (SYMBOL_ENABLED && symbolGeometry) {
    symbolGeometry.attributes.aAtlasOffset.needsUpdate = true;
  }

  relayout();
  refitCamera();
  updateHUD();
  console.log('Reset: opnieuw geshuffeld + ge-jitterd');
}

const resetBtn = document.createElement('button');
resetBtn.textContent = 'Reset';
resetBtn.style.cssText = 'position:fixed;top:10px;right:10px;padding:8px 16px;z-index:999;font-size:14px;cursor:pointer;';
document.body.appendChild(resetBtn);
resetBtn.addEventListener('click', resetAndReshuffle);

[['Bevestig beurt', confirmTurn, 50], ['Ongedaan maken', undoTurn, 90]].forEach(([label, action, top]) => {
  const btn = document.createElement('button');
  btn.textContent = label;
  btn.style.cssText = `position:fixed;top:${top}px;right:10px;padding:8px 16px;z-index:999;font-size:14px;cursor:pointer;`;
  btn.addEventListener('click', action);
  document.body.appendChild(btn);
});

// ═══════════════════ KLIK-DETECTIE ═══════════════════
const raycaster = new THREE.Raycaster();
const HOLD_MS = 350;  // wachttijd voor de tweede steen
const GROW_MS = 300;  // daarna elke zoveel ms nog een steen
let press = null;  // { id, x, y, count, timer } zolang de muisknop op een steen staat

function growSelection() {
  const all = getTilesFrom(press.id);
  press.count = Math.min(press.count + 1, all.length);
  selection = all.slice(0, press.count);
  relayout();
  updateHUD(`${selection.length} gekozen`);
  if (press.count < all.length) press.timer = setTimeout(growSelection, GROW_MS);
}

function cancelPress() {
  if (press) clearTimeout(press.timer);
  press = null;
}

renderer.domElement.style.touchAction = 'none';
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.button !== 2) return;
  cancelPress();
  const rect = renderer.domElement.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);

  const hit = raycaster.intersectObjects([baseMesh, board.surface, rack.group])[0];
  if (!hit) return;

  // Rechtermuisknop: steen van het bord terug naar je rek
  if (e.button === 2) {
    if (hit.object === baseMesh) sendBackToRack(hit.instanceId);
    return;
  }

  if (hit.object === baseMesh) {
    const id = hit.instanceId;
    const tile = tileData[id];
    if (tile.animating) return;
    if (tile.state === 'stack') return clickTile(id);

    // Kort klikken = één steen, vasthouden = steeds één steen erbij
    press = { id, x: e.clientX, y: e.clientY, count: 1 };
    press.timer = setTimeout(growSelection, HOLD_MS);
  } else if (selection.length > 0) {
    if (hit.object === board.surface) {
      const cell = board.getCellAt(tableGroup.worldToLocal(hit.point.clone()));
      if (!placeSelection(cell)) return updateHUD('Hier is niet genoeg ruimte');
    } else {
      returnSelection();
    }
    relayout();
    refitCamera();
    updateHUD();
  }
});

window.addEventListener('pointerup', () => {
  if (!press) return;
  const { id, count } = press;
  cancelPress();
  if (count === 1) clickTile(id);  // anders was het vasthouden
});
window.addEventListener('pointercancel', cancelPress);
window.addEventListener('pointermove', (e) => {
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress();
});

function sendBackToRack(id) {
  const tile = tileData[id];
  if (tile.state !== 'board') return;
  if (tile.committed !== null) return updateHUD('Deze steen lag er al voor deze beurt');

  // Hoort de steen bij de selectie, dan gaat de hele selectie terug
  if (!selection.includes(id)) selection = [id];
  returnSelection();
  relayout();
  refitCamera();
  updateHUD();
}

function clickTile(id) {
  const tile = tileData[id];
  if (tile.animating) return;

  if (tile.state === 'stack') {
    // Pak de bovenste steen van deze stapel
    let topIdx = -1;
    let topLevel = -1;
    for (let i = 0; i < tileCount; i++) {
      const t = tileData[i];
      if (t.state === 'stack' && !t.animating &&
          t.stackIdx === tile.stackIdx && t.stackLevel > topLevel) {
        topIdx = i;
        topLevel = t.stackLevel;
      }
    }
    if (topIdx < 0) return;

    const topTile = tileData[topIdx];
    takeFromStack(topIdx);
    const value = topTile.atlasCol === JOKER_COL ? 'JOKER' : (topTile.atlasCol + 1);
    updateHUD(`${COLOR_ROWS[topTile.atlasRow]} ${value}`);
    return;
  }

  // Steen in rek of op bord: kiezen of loslaten.
  // Gekozen bordstenen + klik op een rekssteen = terug naar het rek.
  if (tile.state === 'rack' && selection.some(i => tileData[i].state === 'board')) {
    returnSelection();
  } else {
    selection = selection.includes(id) ? [] : [id];
  }
  relayout();
  refitCamera();
  updateHUD();
}

// ═══════════════════ ANIMATIE-LOOP ═══════════════════
const dummy = new THREE.Object3D();
const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
const _vec = new THREE.Vector3();
const _localNumOffset = new THREE.Vector3(0, NUMBER_PLANE_Y, D / 2 + 0.01);
const _localSymOffset = new THREE.Vector3(0, SYMBOL_PLANE_Y, D / 2 + 0.01);

renderer.setAnimationLoop(() => {
  const now = performance.now();
  const globalAngle = ROTATION_ENABLED ? (now / 2000) : 0;

  for (let i = 0; i < tileCount; i++) {
    const tile = tileData[i];

    if (tile.animating) {
      const elapsed = now - tile.animStart;
      const t = Math.min(1, elapsed / tile.animDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      tile.curX = tile.animFrom.x + (tile.animTo.x - tile.animFrom.x) * eased;
      tile.curY = tile.animFrom.y + (tile.animTo.y - tile.animFrom.y) * eased;
      tile.curZ = tile.animFrom.z + (tile.animTo.z - tile.animFrom.z) * eased;
      tile.curRotX = tile.animFrom.rotX + (tile.animTo.rotX - tile.animFrom.rotX) * eased;
      tile.curRotY = tile.animFrom.rotY + (tile.animTo.rotY - tile.animFrom.rotY) * eased;
      tile.curRotZ = tile.animFrom.rotZ + (tile.animTo.rotZ - tile.animFrom.rotZ) * eased;

      if (t >= 1) {
        tile.animating = false;
        tile.curX = tile.animTo.x;
        tile.curY = tile.animTo.y;
        tile.curZ = tile.animTo.z;
        tile.curRotX = tile.animTo.rotX;
        tile.curRotY = tile.animTo.rotY;
        tile.curRotZ = tile.animTo.rotZ;
      }
    }

    const totalRotY = tile.curRotY + globalAngle;
    const totalRotZ = tile.curRotZ;
    _euler.set(tile.curRotX, totalRotY, totalRotZ, 'XYZ');

    dummy.position.set(tile.curX, tile.curY, tile.curZ);
    dummy.rotation.copy(_euler);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    baseMesh.setMatrixAt(i, dummy.matrix);

    _vec.copy(_localNumOffset).applyEuler(_euler);
    dummy.position.set(tile.curX + _vec.x, tile.curY + _vec.y, tile.curZ + _vec.z);
    dummy.rotation.copy(_euler);
    dummy.updateMatrix();
    numberMesh.setMatrixAt(i, dummy.matrix);

    if (symbolMesh) {
      _vec.copy(_localSymOffset).applyEuler(_euler);
      dummy.position.set(tile.curX + _vec.x, tile.curY + _vec.y, tile.curZ + _vec.z);
      dummy.rotation.copy(_euler);
      dummy.updateMatrix();
      symbolMesh.setMatrixAt(i, dummy.matrix);
    }
  }

  baseMesh.instanceMatrix.needsUpdate = true;
  numberMesh.instanceMatrix.needsUpdate = true;
  if (symbolMesh) symbolMesh.instanceMatrix.needsUpdate = true;

  renderer.render(scene, camera);
});

// ═══════════════════ RESIZE ═══════════════════
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  refitCamera();
});

// ═══════════════════ START ═══════════════════
relayout();
refitCamera();
printRules();