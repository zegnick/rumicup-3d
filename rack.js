import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const STEP_UP   = 4.2;   // hoogte tussen de rijen (langs de schuine steen)
const STEP_BACK = 0.8;   // elke hogere rij staat zoveel verder van je af
const LEDGE_T   = 0.22;  // dikte richel
const LIP_H     = 0.25;  // opstaand randje vóór de stenen
const PANEL_T   = 0.14;  // dikte rugplaat
const CHEEK_T   = 0.35;  // dikte zijkanten

/**
 * Trapvormig rack. In de lokale assen van de groep geldt:
 * x = breedte, y = omhoog langs de steen, z = naar de speler toe.
 * (baseY, baseZ) is waar het midden van de onderkant van de voorste rij komt.
 */
export function createRack({ tileW, tileH, tileD, gapX, rows, tilt, centerX, baseY, baseZ, tableZ }) {
  const group = new THREE.Group();
  group.position.set(centerX, baseY, baseZ);
  group.rotation.x = tilt;

  const material = new THREE.MeshStandardMaterial({ color: 0x222224, roughness: 0.55, metalness: 0.15 });
  const sideMaterial = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.5, metalness: 0.15 });

  const front = tileD / 2 + 0.22;   // voorkant richel
  const back  = -tileD / 2;         // achterkant steen

  function addBox(w, h, d, y, z) {
    const radius = Math.min(h, d) * 0.3;
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), material);
    mesh.position.set(0, y, z);
    group.add(mesh);
  }

  // Zet een punt (y, z) van de tafel om naar de gekantelde assen [z, y] van het rack
  function fromTable(y, z) {
    const dy = y - baseY, dz = z - baseZ;
    return [
      -dy * Math.sin(tilt) + dz * Math.cos(tilt),
       dy * Math.cos(tilt) + dz * Math.sin(tilt),
    ];
  }

  function addCheek(x) {
    const topU = (rows - 1) * STEP_UP + tileH * 0.65;
    const topN = -(rows - 1) * STEP_BACK + back - PANEL_T;
    const topY = baseY + topU * Math.cos(tilt) - topN * Math.sin(tilt);

    const points = [fromTable(baseY - 0.6, tableZ), [front + 0.05, -LEDGE_T]];
    for (let r = 0; r < rows; r++) {
      const n = front + 0.05 - r * STEP_BACK;
      const u = r * STEP_UP;
      if (r > 0) points.push([n, u - LEDGE_T]);
      points.push([n, u + 0.7], [back - r * STEP_BACK, u + 1.8]);
    }
    points.push([topN, topU], fromTable(topY + 1.2, tableZ));

    const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: CHEEK_T - 0.1,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelOffset: -0.05,
      bevelSegments: 2,
    });
    geo.rotateY(-Math.PI / 2);
    geo.translate((CHEEK_T - 0.1) / 2, 0, 0);
    const mesh = new THREE.Mesh(geo, sideMaterial);
    mesh.position.x = x;
    group.add(mesh);
  }

  let currentCols = 0;

  // Bouwt het model opnieuw, zodat de ronde hoeken niet uitrekken
  function setColumns(cols) {
    if (cols === currentCols) return;
    currentCols = cols;
    for (const mesh of [...group.children]) {
      mesh.geometry.dispose();
      group.remove(mesh);
    }
    const width = cols * (tileW + gapX) + 0.4;

    for (let r = 0; r < rows; r++) {
      const u = r * STEP_UP;
      const n = -r * STEP_BACK;
      const depth = front - back + PANEL_T;
      addBox(width, LEDGE_T, depth, u - LEDGE_T / 2, n + (front + back - PANEL_T) / 2);
      addBox(width, LIP_H, 0.12, u + LIP_H / 2 - 0.02, n + front - 0.06);
      const panelH = r < rows - 1 ? STEP_UP - LEDGE_T : tileH * 0.6;
      addBox(width, panelH, PANEL_T, u + panelH / 2, n + back - PANEL_T / 2);
    }
    addCheek(-(width + CHEEK_T) / 2);
    addCheek((width + CHEEK_T) / 2);
  }

  // Positie (in tafelcoördinaten) van het midden van een steen
  function getSlotPosition(col, row) {
    const u = row * STEP_UP + tileH / 2;
    const n = -row * STEP_BACK;
    return {
      x: centerX + (col - (currentCols - 1) / 2) * (tileW + gapX),
      y: baseY + u * Math.cos(tilt) - n * Math.sin(tilt),
      z: baseZ + u * Math.sin(tilt) + n * Math.cos(tilt),
    };
  }

  // Omvang van rack + stenen, voor het passend maken van de camera
  function getBounds() {
    const box = new THREE.Box3();
    group.updateMatrix();
    for (const mesh of group.children) {
      mesh.updateMatrix();
      mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox.clone()
        .applyMatrix4(mesh.matrix).applyMatrix4(group.matrix));
    }
    const top = getSlotPosition(0, rows - 1);
    box.expandByPoint(new THREE.Vector3(centerX, top.y + 1, top.z + tileH / 2));
    return box;
  }

  return { group, setColumns, getSlotPosition, getBounds };
}