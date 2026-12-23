import * as THREE from 'three';

// ═══════════════════ CONFIG ═══════════════════
export const W = 2.7;
export const H = 4;
export const D = 0.55;

export const NORMAL_MAP_PATH = 'weird-normal.jpg';
export const COLOR_MAP_PATH  = 'evil-color-map.jpg';

export const JOKER_IMAGE_PATHS = {
  black:  'joker-black.png',
  blue:   'joker-blue.png',
  red:    'joker-red.png',
  yellow: 'joker-yellow.png',
};

export const USE_SAVED_ATLAS         = true;
export const SAVED_ATLAS_COLOR_PATH  = 'numbers-atlas-color.png';
export const SAVED_ATLAS_NORMAL_PATH = 'numbers-atlas-normal.png';
export const AUTO_DOWNLOAD_ATLAS     = false;

export const NORMAL_SCALE = new THREE.Vector2(1, 1);
export const NUMBER_CENTER_Y    = 0.38;
export const NUMBER_CIRCLE_DIAM = 0.55;

export const NUMBER_CELL_H = 48;
export const NUMBER_CELL_W = 48;
export const NUMBER_CELL_DIAM_FRAC = 0.98;

export const JOKER_IMAGE_SIZE_PX = 36;
export const JOKER_IMAGE_FRAC    = JOKER_IMAGE_SIZE_PX / NUMBER_CELL_H;
export const JOKER_EMBOSS        = true;

// ─── Symbolen ───
export const SYMBOL_ENABLED   = true;
export const SYMBOL_COL       = 14;
export const SYMBOL_IMAGE_SIZE_PX = 36;
export const SYMBOL_FRAC      = SYMBOL_IMAGE_SIZE_PX / NUMBER_CELL_H;
export const SYMBOL_CENTER_Y  = 0.78;
export const SYMBOL_PLANE_SIZE = 0.9;
export const SYMBOL_EMBOSS    = true;

export const SYMBOL_IMAGE_PATHS = {
  black:  null,
  blue:   null,
  red:    null,
  yellow: null,
};

export const SYMBOL_BUILTIN_SHAPES = {
  black:  'diamond',
  blue:   'circle',
  red:    'triangle',
  yellow: 'square',
};

export const NUMBER_PLANE_SIZE = NUMBER_CIRCLE_DIAM * Math.min(W, H);
export const NUMBER_PLANE_Y    = (0.5 - NUMBER_CENTER_Y) * H;
export const SYMBOL_PLANE_Y    = (0.5 - SYMBOL_CENTER_Y) * H;

export const EMBOSS_STRENGTH = 1.1;
export const EMBOSS_BLUR     = 1;

export const COLOR_ROWS = ['black', 'blue', 'red', 'yellow'];
export const JOKER_COL  = 13;
export const ATLAS_COLS = SYMBOL_ENABLED ? 15 : 14;
export const ATLAS_ROWS = 4;

export const RUMMIKUB_COLORS = {
  black:  '#1a1a1a',
  blue:   '#1a4dff',
  red:    '#d41a1a',
  yellow: '#f0a000',
};

// ─── Reflectie (alleen overlay) ───
export const OVERLAY_ROUGHNESS         = 0.2;
export const OVERLAY_METALNESS         = 0.15;
export const OVERLAY_ENVMAP_INTENSITY  = 0.8;
export const ENV_BLUR                  = 0.04;

// ─── Tafel-view ───
export const CAMERA_FOV         = 50;
export const CAMERA_ELEVATION   = 50;
export const CAMERA_FIT_MULT    = 1.08;  // marge rond het beeld

export const TABLE_COLOR        = 0x1a3a1a;
export const TABLE_SIZE         = 300;
export const TABLE_Y            = -0.4;

// ─── Stapels: 2×4, rechts, 90° gedraaid ───
export const STACK_ROT_Z    = Math.PI / 2;
export const STACK_Z_STEP   = 0.5;
export const STACK_GRID_COLS = 2;
export const STACK_GRID_ROWS = 4;
export const STACK_COUNT     = STACK_GRID_COLS * STACK_GRID_ROWS;
export const STACK_GAP_X     = 0.5;
export const STACK_GAP_Y     = 0.5;
export const STACK_CENTER_X  = 20;
export const STACK_CENTER_Y  = 8;
export const STACK_JITTER_X  = 0.15;
export const STACK_JITTER_Y  = 0.15;

export const STACK_CELL_W = H;
export const STACK_CELL_H = W;

export const STACK_X = [];
export const STACK_Y = [];
for (let i = 0; i < STACK_COUNT; i++) {
  const col = i % STACK_GRID_COLS;
  const row = Math.floor(i / STACK_GRID_COLS);
  STACK_X.push(STACK_CENTER_X + (col - (STACK_GRID_COLS - 1) / 2) * (STACK_CELL_W + STACK_GAP_X));
  STACK_Y.push(STACK_CENTER_Y + ((STACK_GRID_ROWS - 1) / 2 - row) * (STACK_CELL_H + STACK_GAP_Y));
}

// ─── Rack (model staat in rack.js) ───
export const RACK_BASE_COLS = 10;
export const RACK_ROW_COUNT = 2;
export const RACK_GAP_X     = 0.3;
export const RACK_CENTER_X  = -12;
export const RACK_TILT_X    = THREE.MathUtils.degToRad(75);
export const RACK_BASE_Y    = -15.0;
export const RACK_BASE_Z    = -0.05;

export const ROTATION_ENABLED = false;

export const FACE_DOWN_ROT_Y = Math.PI;
export const FACE_UP_ROT_Y   = 0;
// ══════════════════════════════════════════════