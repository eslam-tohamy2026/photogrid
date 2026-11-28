/* photogrid - print-ready photo sheets measured in millimetres. Zero dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Photogrid = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MM_PER_INCH = 25.4;

  var SPECS = {
    us:       { label: 'US passport',      w: 50.8, h: 50.8, head: 'head 50-69% of the height' },
    schengen: { label: 'Schengen / UK',    w: 35,   h: 45,   head: 'head 70-80% of the height' },
    egypt:    { label: 'Egypt visa / ID',  w: 40,   h: 60,   head: 'head 75-80% of the height' },
    canada:   { label: 'Canada passport',  w: 50,   h: 70,   head: 'head 31-36 mm tall' },
    china:    { label: 'China visa',       w: 33,   h: 48,   head: 'head 28-33 mm tall' },
    india:    { label: 'India visa',       w: 51,   h: 51,   head: 'head 25-35 mm tall' },
    japan:    { label: 'Japan visa',       w: 35,   h: 45,   head: 'head 32-36 mm tall' },
    australia:{ label: 'Australia passport', w: 35, h: 45,   head: 'head 32-36 mm tall' },
    custom:   { label: 'Custom size',      w: 35,   h: 45,   head: '' }
  };

  var SHEETS = {
    '4x6':    { label: '4x6 in',  w: 152.4, h: 101.6 },
    '5x7':    { label: '5x7 in',  w: 177.8, h: 127 },
    'a4':     { label: 'A4',      w: 210,   h: 297 },
    'a5':     { label: 'A5',      w: 148,   h: 210 },
    'letter': { label: 'Letter',  w: 215.9, h: 279.4 }
  };

  function mmToPx(mm, dpi) { return (mm / MM_PER_INCH) * dpi; }
  function pxToMm(px, dpi) { return (px / dpi) * MM_PER_INCH; }
  function round(n, d) { var p = Math.pow(10, d == null ? 2 : d); return Math.round(n * p) / p; }

  function layoutFor(specW, specH, sheetW, sheetH, gap, margin, allowRotate) {
    gap = gap == null ? 2 : gap;
    margin = margin == null ? 4 : margin;
    var usableW = sheetW - 2 * margin;
    var usableH = sheetH - 2 * margin;
    function fit(cw, ch) {
      if (cw <= 0 || ch <= 0) return { cols: 0, rows: 0, count: 0 };
      var cols = Math.floor((usableW + gap) / (cw + gap));
      var rows = Math.floor((usableH + gap) / (ch + gap));
      return { cols: Math.max(0, cols), rows: Math.max(0, rows), count: Math.max(0, cols) * Math.max(0, rows) };
    }
    var normal = fit(specW, specH);
    var turned = allowRotate === false ? { count: -1 } : fit(specH, specW);
    var useTurned = turned.count > normal.count;
    var chosen = useTurned ? turned : normal;
    var cellW = useTurned ? specH : specW;
    var cellH = useTurned ? specW : specH;
    var totalW = chosen.cols * cellW + Math.max(0, chosen.cols - 1) * gap;
    var totalH = chosen.rows * cellH + Math.max(0, chosen.rows - 1) * gap;
    var startX = (sheetW - totalW) / 2;
    var startY = (sheetH - totalH) / 2;
    var cells = [];
    for (var r = 0; r < chosen.rows; r++) {
      for (var c = 0; c < chosen.cols; c++) {
        cells.push({ x: startX + c * (cellW + gap), y: startY + r * (cellH + gap), w: cellW, h: cellH });
      }
    }
    return {
      cols: chosen.cols, rows: chosen.rows, count: chosen.count, rotated: useTurned,
      cellW: cellW, cellH: cellH, gap: gap, margin: margin,
      totalW: totalW, totalH: totalH, startX: startX, startY: startY, cells: cells
    };
  }

  function computeLayout(opts) {
    var spec = SPECS[opts.spec] || SPECS.custom;
    var sheet = SHEETS[opts.sheet] || SHEETS.a4;
    var specW = opts.specW != null ? opts.specW : spec.w;
    var specH = opts.specH != null ? opts.specH : spec.h;
    var sheetW = opts.sheetW != null ? opts.sheetW : sheet.w;
    var sheetH = opts.sheetH != null ? opts.sheetH : sheet.h;
    var out = layoutFor(specW, specH, sheetW, sheetH, opts.gap, opts.margin, opts.allowRotate);
    out.specW = specW; out.specH = specH; out.sheetW = sheetW; out.sheetH = sheetH;
    out.specLabel = spec.label; out.sheetLabel = sheet.label;
    return out;
  }

  // where the source image lands inside one cell (mm), with zoom and pan
  function coverRect(srcW, srcH, cellW, cellH, zoom, ox, oy) {
    zoom = zoom || 1; ox = ox || 0; oy = oy || 0;
    var scale = Math.max(cellW / srcW, cellH / srcH) * zoom;
    var dw = srcW * scale;
    var dh = srcH * scale;
    var x = (cellW - dw) / 2 + ox * (dw - cellW) / 2;
    var y = (cellH - dh) / 2 + oy * (dh - cellH) / 2;
    return { x: x, y: y, w: dw, h: dh, scale: scale };
  }

  function pixelsNeeded(specW, specH, dpi) {
    return { w: Math.round(mmToPx(specW, dpi)), h: Math.round(mmToPx(specH, dpi)) };
  }

  function cropMarks(cell, length, offset) {
    length = length || 3; offset = offset || 1;
    var x0 = cell.x, y0 = cell.y, x1 = cell.x + cell.w, y1 = cell.y + cell.h;
    var o = offset, l = length;
    return [
      [[x0 - o - l, y0], [x0 - o, y0]], [[x0, y0 - o - l], [x0, y0 - o]],
      [[x1 + o, y0], [x1 + o + l, y0]], [[x1, y0 - o - l], [x1, y0 - o]],
      [[x0 - o - l, y1], [x0 - o, y1]], [[x0, y1 + o], [x0, y1 + o + l]],
      [[x1 + o, y1], [x1 + o + l, y1]], [[x1, y1 + o], [x1, y1 + o + l]]
    ];
  }

  // SVG sheet for print shops and the CLI
  function sheetSVG(cfg) {
    var lay = cfg.layout;
    var img = cfg.imageDataUri || '';
    var rect = cfg.crop || coverRect(cfg.srcW || 1, cfg.srcH || 1, lay.cellW, lay.cellH, cfg.zoom, cfg.ox, cfg.oy);
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + lay.sheetW + 'mm" height="' + lay.sheetH + 'mm" viewBox="0 0 ' + lay.sheetW + ' ' + lay.sheetH + '">');
    parts.push('<rect width="' + lay.sheetW + '" height="' + lay.sheetH + '" fill="#ffffff"/>');
    lay.cells.forEach(function (cell, i) {
      var id = 'c' + i;
      parts.push('<clipPath id="' + id + '"><rect x="' + round(cell.x, 3) + '" y="' + round(cell.y, 3) + '" width="' + round(cell.w, 3) + '" height="' + round(cell.h, 3) + '"/></clipPath>');
      if (img) {
        parts.push('<image clip-path="url(#' + id + ')" x="' + round(cell.x + rect.x, 3) + '" y="' + round(cell.y + rect.y, 3) +
          '" width="' + round(rect.w, 3) + '" height="' + round(rect.h, 3) +
          '" preserveAspectRatio="none" xlink:href="' + img + '"/>');
      } else {
        parts.push('<rect clip-path="url(#' + id + ')" x="' + round(cell.x, 3) + '" y="' + round(cell.y, 3) + '" width="' + round(cell.w, 3) + '" height="' + round(cell.h, 3) + '" fill="#e9edf1"/>');
      }
      if (cfg.marks !== false) {
        cropMarks(cell, cfg.markLength, cfg.markOffset).forEach(function (seg) {
          parts.push('<line x1="' + round(seg[0][0], 3) + '" y1="' + round(seg[0][1], 3) + '" x2="' + round(seg[1][0], 3) + '" y2="' + round(seg[1][1], 3) + '" stroke="#000000" stroke-width="0.15"/>');
        });
      }
      if (cfg.cutLines) {
        parts.push('<rect x="' + round(cell.x, 3) + '" y="' + round(cell.y, 3) + '" width="' + round(cell.w, 3) + '" height="' + round(cell.h, 3) + '" fill="none" stroke="#000000" stroke-width="0.1"/>');
      }
    });
    parts.push('</svg>');
    return parts.join('\n');
  }

  return {
    SPECS: SPECS,
    SHEETS: SHEETS,
    MM_PER_INCH: MM_PER_INCH,
    mmToPx: mmToPx,
    pxToMm: pxToMm,
    computeLayout: computeLayout,
    coverRect: coverRect,
    pixelsNeeded: pixelsNeeded,
    cropMarks: cropMarks,
    sheetSVG: sheetSVG
  };
});
