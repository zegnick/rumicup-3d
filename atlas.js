import { NUMBER_CELL_H, NUMBER_CELL_W, NUMBER_CELL_DIAM_FRAC, JOKER_IMAGE_FRAC, JOKER_EMBOSS, SYMBOL_ENABLED, SYMBOL_COL, SYMBOL_FRAC, SYMBOL_EMBOSS, EMBOSS_STRENGTH, EMBOSS_BLUR, COLOR_ROWS, JOKER_COL, ATLAS_COLS, ATLAS_ROWS, RUMMIKUB_COLORS } from './config.js';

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
  if (imgAspect > cellAspect) { dw = cellW * JOKER_IMAGE_FRAC; dh = dw / imgAspect; }
  else { dh = cellH * JOKER_IMAGE_FRAC; dw = dh * imgAspect; }
  ctx.imageSmoothingEnabled = dw < img.width;
  const dx = Math.round((cellW - dw) / 2);
  const dy = Math.round((cellH - dh) / 2);
  ctx.drawImage(img, dx, dy, Math.round(dw), Math.round(dh));
}

export function makeShapeFn(shapeName) {
  return (ctx, w, h, color) => {
    const cx = w / 2, cy = h / 2;
    const s = Math.min(w, h) * SYMBOL_FRAC * 0.45;
    ctx.fillStyle = color;
    switch (shapeName) {
      case 'diamond':
        ctx.beginPath();
        ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx, cy + s); ctx.lineTo(cx - s, cy);
        ctx.closePath(); ctx.fill();
        break;
      case 'circle':
        ctx.beginPath(); ctx.arc(cx, cy, s, 0, Math.PI * 2); ctx.fill();
        break;
      case 'triangle':
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s * 0.87, cy + s * 0.5);
        ctx.lineTo(cx - s * 0.87, cy + s * 0.5);
        ctx.closePath(); ctx.fill();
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
    if (imgAspect > cellAspect) { dw = cellW * SYMBOL_FRAC; dh = dw / imgAspect; }
    else { dh = cellH * SYMBOL_FRAC; dw = dh * imgAspect; }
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
    if (imgAspect > cellAspect) { dw = cellW * SYMBOL_FRAC; dh = dw / imgAspect; }
    else { dh = cellH * SYMBOL_FRAC; dw = dh * imgAspect; }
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

export function buildNumberAtlas(jokerImages, symbolSources) {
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

export function downloadCanvas(canvas, filename) {
  canvas.toBlob(blob => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  });
}