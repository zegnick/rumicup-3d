import * as THREE from 'three';
import { W, H, D, TABLE_Y } from './config.js';

const COLS = 19, ROWS = 8;
const CELL_W = W + 0.1, CELL_H = H + 0.5;
const CENTER_X = -12, CENTER_Y = 14.75;
const LEFT = CENTER_X - COLS * CELL_W / 2;
const TOP = CENTER_Y + ROWS * CELL_H / 2;

export function createBoard() {
  const group = new THREE.Group();

  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(COLS * CELL_W, ROWS * CELL_H),
    new THREE.MeshStandardMaterial({ color: 0x245024, roughness: 0.95 })
  );
  surface.position.set(CENTER_X, CENTER_Y, TABLE_Y + 0.02);
  group.add(surface);

  const points = [];
  for (let c = 0; c <= COLS; c++) {
    points.push(LEFT + c * CELL_W, TOP, 0, LEFT + c * CELL_W, TOP - ROWS * CELL_H, 0);
  }
  for (let r = 0; r <= ROWS; r++) {
    points.push(LEFT, TOP - r * CELL_H, 0, LEFT + COLS * CELL_W, TOP - r * CELL_H, 0);
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x3d6e3d }));
  lines.position.z = TABLE_Y + 0.03;
  group.add(lines);

  const unit = new THREE.PlaneGeometry(1, 1);
  const okMat = new THREE.MeshBasicMaterial({ color: 0x35d04a });
  const badMat = new THREE.MeshBasicMaterial({ color: 0xd03a35 });
  const marks = new THREE.Group();
  group.add(marks);

  const column = cell => cell % COLS;
  const rowOf = cell => Math.floor(cell / COLS);

  function getCellPosition(cell) {
    return {
      x: LEFT + (column(cell) + 0.5) * CELL_W,
      y: TOP - (rowOf(cell) + 0.5) * CELL_H,
      z: TABLE_Y + D / 2 + 0.05,
    };
  }

  function getCellAt(point) {
    const c = THREE.MathUtils.clamp(Math.floor((point.x - LEFT) / CELL_W), 0, COLS - 1);
    const r = THREE.MathUtils.clamp(Math.floor((TOP - point.y) / CELL_H), 0, ROWS - 1);
    return r * COLS + c;
  }

  // Stenen die naast elkaar in dezelfde rij liggen vormen samen één set
  function getSets(tiles) {
    const placed = tiles.filter(t => t.state === 'board').sort((a, b) => a.cell - b.cell);
    const sets = [];
    let prev = null;
    for (const tile of placed) {
      const joins = prev && tile.cell === prev.cell + 1 && rowOf(tile.cell) === rowOf(prev.cell);
      if (joins) sets[sets.length - 1].push(tile);
      else sets.push([tile]);
      prev = tile;
    }
    return sets;
  }

  // Groene of rode streep onder elke set
  function showResults(results) {
    marks.clear();
    for (const { tiles, valid } of results) {
      const first = getCellPosition(tiles[0].cell);
      const mark = new THREE.Mesh(unit, valid ? okMat : badMat);
      mark.scale.set(tiles.length * CELL_W - 0.2, 0.18, 1);
      mark.position.set(
        first.x + (tiles.length - 1) * CELL_W / 2,
        first.y - CELL_H / 2 + 0.14,
        TABLE_Y + 0.05
      );
      marks.add(mark);
    }
  }

  function getBounds() {
    return new THREE.Box3(
      new THREE.Vector3(LEFT, TOP - ROWS * CELL_H, TABLE_Y),
      new THREE.Vector3(LEFT + COLS * CELL_W, TOP, TABLE_Y + 1.5)
    );
  }

  return { group, surface, getRow: rowOf, getCellPosition, getCellAt, getSets, showResults, getBounds };
}