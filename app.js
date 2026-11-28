/* photogrid 2.0.0 - print-ready photo sheets measured in millimetres. Zero dependencies.
 *
 * Photo sizes and head rules were checked against the issuing authority's
 * own published rules on 28 November 2026 (US Dept. of State, GOV.UK,
 * IRCC/Canada.ca, Australian Passport Office, NZ Dept. of Internal Affairs,
 * MOFA Japan, MFA China, Bureau of Immigration India, NVİ Türkiye,
 * Polícia Federal Brazil, PENA/MFA Egypt). Rules change: the authority
 * that issues the document makes the final call, so check its page
 * before you submit. See README.md for the source of every figure.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Photogrid = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MM_PER_INCH = 25.4;
  var VERSION = '2.0.0';

  // w, h: photo in mm. headMin/headMax: head height in mm, chin to crown.
  // headMin/headMax null means the authority publishes no head-size rule.
  // crownTop: where the crown of an average head sits, mm from the top edge
  // (only set where the authority pins it, e.g. China). source: who publishes
  // the rule. note: the one thing about this document a user most often gets
  // wrong, in plain words.
  var SPECS = {
    us:        { label: 'US passport',        w: 50.8, h: 50.8, headMin: 25,   headMax: 35,   source: 'US Dept. of State', note: 'Head 1 to 1⅜ in, chin to crown. Same size for a US visa photo.' },
    schengen:  { label: 'Schengen visa',      w: 35,   h: 45,   headMin: 32,   headMax: 36,   source: 'ICAO Doc 9303; German missions', note: 'Face 70–80% of the height. One spec for all Schengen states.' },
    uk:        { label: 'UK passport',        w: 35,   h: 45,   headMin: 29,   headMax: 34,   source: 'GOV.UK / HM Passport Office', note: 'Same 35×45 frame as Schengen, smaller head: 29–34 mm, not 32–36.' },
    egypt:     { label: 'Egypt passport',     w: 40,   h: 60,   headMin: null, headMax: null, source: 'PENA / MFA Egypt', note: 'Egypt publishes no head-size rule. White background, 3 photos in Egypt (4 abroad). The embassy in Washington asks for 2×2 in instead.' },
    canada:    { label: 'Canada passport',    w: 50,   h: 70,   headMin: 31,   headMax: 36,   source: 'IRCC / Canada.ca', note: '2 identical prints. One must carry the guarantor signature and the studio stamp on the back.' },
    china:     { label: 'China visa',         w: 33,   h: 48,   headMin: 28,   headMax: 33,   crownTop: 4, source: 'MFA China / CVASC', note: 'Crown 3–5 mm from the top, chin at least 7 mm from the bottom. Glossy paper.' },
    india:     { label: 'India visa / OCI',   w: 51,   h: 51,   headMin: 25,   headMax: 35,   source: 'Bureau of Immigration, India', note: 'Square 2×2 in. The Passport Seva digital upload is 35×45 mm — a different photo.' },
    japan:     { label: 'Japan visa',         w: 45,   h: 45,   headMin: 32,   headMax: 36,   source: 'MOFA Japan', note: 'Square 45×45 mm — not 35×45. That is the Japanese passport size. Applications made in mainland China use 35×45 instead.' },
    australia: { label: 'Australia passport', w: 35,   h: 45,   headMin: 32,   headMax: 36,   source: 'Australian Passport Office', note: 'Prints 35–40 × 45–50 mm are accepted. Dye-sublimation print on glossy paper of 200 gsm or more — not inkjet.' },
    newzealand:{ label: 'New Zealand passport', w: 35, h: 45,  headMin: 29,   headMax: 34,   source: 'NZ Dept. of Internal Affairs', note: 'Face about 60–70% of the height; the paper form says the head including hair may reach 80%. Run the file through DIA’s online photo checker.' },
    turkey:    { label: 'Türkiye passport',   w: 50,   h: 60,   headMin: 32,   headMax: 36,   source: 'NVİ, Türkiye Ministry of Interior', note: 'Do not let the photographer trim the print to 35×45 mm — the 50×60 print is scanned.' },
    brazil:    { label: 'Brazil passport (under 5)', w: 50, h: 70, headMin: 49, headMax: 56, source: 'Polícia Federal, Brazil', note: 'Face 70–80% of the height. In Brazil only children under 5 hand in a print; adults are photographed at the PF appointment.' },
    uae:       { label: 'UAE / Dubai visa',   w: 43,   h: 55,   headMin: 38.5, headMax: 44,   source: 'ICP (UAE), working convention', note: 'Face 70–80% of the frame. 43×55 is the size typing centres cut to; ICP’s own published spec gives a 35–40 mm width, so confirm with your portal.' },
    custom:    { label: 'Custom size',        w: 35,   h: 45,   headMin: null, headMax: null, source: '', note: '' }
  };

  var SHEETS = {
    '4x6':    { label: '4x6 in',   w: 152.4, h: 101.6 },
    '10x15':  { label: '10x15 cm', w: 150,   h: 100 },
    '5x7':    { label: '5x7 in',   w: 177.8, h: 127 },
    'a4':     { label: 'A4',       w: 210,   h: 297 },
    'a5':     { label: 'A5',       w: 148,   h: 210 },
    'letter': { label: 'Letter',   w: 215.9, h: 279.4 },
    'custom': { label: 'Custom paper', w: 210, h: 297 }
  };

  function mmToPx(mm, dpi) { return (mm / MM_PER_INCH) * dpi; }
  function pxToMm(px, dpi) { return (px / dpi) * MM_PER_INCH; }
  function round(n, d) { var p = Math.pow(10, d == null ? 2 : d); return Math.round(n * p) / p; }
  function isFiniteNumber(n) { return typeof n === 'number' && isFinite(n); }

  function layoutFor(specW, specH, sheetW, sheetH, gap, margin, allowRotate) {
    gap = gap == null ? 2 : Math.max(0, gap);
    margin = margin == null ? 4 : Math.max(0, margin);
    var usableW = sheetW - 2 * margin;
    var usableH = sheetH - 2 * margin;
    function fit(cw, ch) {
      if (cw <= 0 || ch <= 0 || usableW <= 0 || usableH <= 0) return { cols: 0, rows: 0, count: 0 };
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
    opts = opts || {};
    var spec = SPECS[opts.spec] || SPECS.custom;
    var sheet = SHEETS[opts.sheet] || SHEETS.a4;
    var specW = opts.specW != null ? opts.specW : spec.w;
    var specH = opts.specH != null ? opts.specH : spec.h;
    var sheetW = opts.sheetW != null ? opts.sheetW : sheet.w;
    var sheetH = opts.sheetH != null ? opts.sheetH : sheet.h;
    if (!isFiniteNumber(specW) || !isFiniteNumber(specH) || specW <= 0 || specH <= 0) {
      throw new Error('photogrid: photo size must be positive numbers of millimetres');
    }
    if (!isFiniteNumber(sheetW) || !isFiniteNumber(sheetH) || sheetW <= 0 || sheetH <= 0) {
      throw new Error('photogrid: paper size must be positive numbers of millimetres');
    }
    var out = layoutFor(specW, specH, sheetW, sheetH, opts.gap, opts.margin, opts.allowRotate);
    out.specW = specW; out.specH = specH; out.sheetW = sheetW; out.sheetH = sheetH;
    out.specLabel = spec.label; out.sheetLabel = sheet.label;
    out.headMin = spec.headMin; out.headMax = spec.headMax;
    return out;
  }

  // Where the head should sit inside one photo, in mm from the top edge.
  // Returns null when the authority publishes no head-size rule.
  // crownY: top of an average head; topMinY/topMaxY: the band the crown
  // must fall in for the smallest/largest allowed head, given the chin line.
  // eyeY is approximate (eyes sit just above the middle of the head).
  function headGuide(spec) {
    if (!spec || spec.headMin == null || spec.headMax == null) return null;
    var mid = (spec.headMin + spec.headMax) / 2;
    var chinY, crownY;
    if (spec.crownTop != null) {
      crownY = spec.crownTop;
      chinY = crownY + mid;
    } else {
      chinY = spec.h - Math.max(4, 0.10 * spec.h);
      crownY = chinY - mid;
    }
    return {
      headMid: mid,
      chinY: round(chinY, 2),
      crownY: round(crownY, 2),
      topMinY: round(chinY - spec.headMax, 2),
      topMaxY: round(chinY - spec.headMin, 2),
      eyeY: round(crownY + 0.48 * mid, 2)
    };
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

  // Placement of the image for one cell, in mm.
  // Unturned cells: (x, y) is the image's top-left corner relative to the
  // cell's top-left corner. Turned cells (the layout rotated the photo 90
  // degrees to fit more on the sheet): draw the image inside
  // translate(cx, cy) + rotate(90), where (x, y) is relative to the centre
  // of the cell and the portrait photo occupies x in [-cellH/2, cellH/2],
  // y in [-cellW/2, cellW/2]. The printed piece is then turned upright
  // after cutting, with the face the right way up.
  function cellImagePlacement(layout, cell, srcW, srcH, zoom, ox, oy) {
    var cx = cell.x + cell.w / 2;
    var cy = cell.y + cell.h / 2;
    if (!layout.rotated) {
      var r = coverRect(srcW, srcH, cell.w, cell.h, zoom, ox, oy);
      return { rotated: false, angle: 0, cx: cx, cy: cy, x: r.x, y: r.y, w: r.w, h: r.h };
    }
    var pr = coverRect(srcW, srcH, cell.h, cell.w, zoom, ox, oy);
    return {
      rotated: true, angle: 90, cx: cx, cy: cy,
      x: pr.x - cell.h / 2, y: pr.y - cell.w / 2, w: pr.w, h: pr.h
    };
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

  // Image dimensions from raw bytes. JPEG (with EXIF orientation applied),
  // PNG, WebP (lossy, lossless and extended), GIF and BMP. Returns
  // { w, h, format } or null when the format is not recognised.
  function imageSize(buf) {
    if (!buf || buf.length < 12) return null;
    function u16le(o) { return buf[o] | (buf[o + 1] << 8); }
    function u16be(o) { return (buf[o] << 8) | buf[o + 1]; }
    function u32be(o) { return ((buf[o] << 24) | (buf[o + 1] << 16) | (buf[o + 2] << 8) | buf[o + 3]) >>> 0; }
    function ascii(o, n) {
      var s = '';
      for (var i = 0; i < n; i++) s += String.fromCharCode(buf[o + i]);
      return s;
    }
    // PNG
    if (buf[0] === 0x89 && ascii(1, 3) === 'PNG') {
      if (buf.length < 26) return null;
      return { w: u32be(16), h: u32be(20), format: 'png' };
    }
    // GIF
    if (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a') {
      return { w: u16le(6), h: u16le(8), format: 'gif' };
    }
    // BMP
    if (buf[0] === 0x42 && buf[1] === 0x4D && buf.length >= 26) {
      var bw = buf[18] | (buf[19] << 8) | (buf[20] << 16) | (buf[21] << 24);
      var bh = buf[22] | (buf[23] << 8) | (buf[24] << 16) | (buf[25] << 24);
      return { w: Math.abs(bw), h: Math.abs(bh), format: 'bmp' };
    }
    // WebP
    if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
      var kind = ascii(12, 4);
      if (kind === 'VP8X' && buf.length >= 30) {
        return { w: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)), h: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)), format: 'webp' };
      }
      if (kind === 'VP8L' && buf.length >= 25) {
        var b1 = buf[21], b2 = buf[22], b3 = buf[23], b4 = buf[24];
        return { w: 1 + (b1 | ((b2 & 0x3F) << 8)), h: 1 + (((b2 >> 6) | (b3 << 2) | ((b4 & 0x0F) << 10))), format: 'webp' };
      }
      if (kind === 'VP8 ' && buf.length >= 30) {
        if (buf[23] !== 0x9D || buf[24] !== 0x01 || buf[25] !== 0x2A) return null;
        return { w: u16le(26) & 0x3FFF, h: u16le(28) & 0x3FFF, format: 'webp' };
      }
      return null;
    }
    // JPEG
    if (buf[0] === 0xFF && buf[1] === 0xD8) {
      var orientation = 1;
      var i = 2;
      while (i + 4 <= buf.length) {
        if (buf[i] !== 0xFF) { i++; continue; }
        var marker = buf[i + 1];
        if (marker === 0xD8 || marker === 0xD9 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue; }
        var len = u16be(i + 2);
        if (len < 2 || i + 2 + len > buf.length) break;
        if (marker === 0xE1 && len >= 8 && ascii(i + 4, 6) === 'Exif\0\0') {
          var o = readExifOrientation(buf, i + 10, len - 8);
          if (o) orientation = o;
        }
        if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
          var h = u16be(i + 5), w = u16be(i + 7);
          if (orientation >= 5 && orientation <= 8) { var t = w; w = h; h = t; }
          return { w: w, h: h, format: 'jpeg', orientation: orientation };
        }
        i += 2 + len;
      }
      return null;
    }
    return null;
  }

  function readExifOrientation(buf, base, len) {
    if (len < 8) return 0;
    var le = buf[base] === 0x49 && buf[base + 1] === 0x49;
    function u16(o) { return le ? (buf[o] | (buf[o + 1] << 8)) : ((buf[o] << 8) | buf[o + 1]); }
    function u32(o) {
      if (le) return (buf[o] | (buf[o + 1] << 8) | (buf[o + 2] << 16) | (buf[o + 3] << 24)) >>> 0;
      return ((buf[o] << 24) | (buf[o + 1] << 16) | (buf[o + 2] << 8) | buf[o + 3]) >>> 0;
    }
    if (u16(base + 2) !== 42) return 0;
    var ifd = base + u32(base + 4);
    if (ifd + 2 > base + len) return 0;
    var entries = u16(ifd);
    for (var k = 0; k < entries; k++) {
      var e = ifd + 2 + k * 12;
      if (e + 12 > base + len) break;
      if (u16(e) === 0x0112) return u16(e + 8);
    }
    return 0;
  }

  // CRC-32 (IEEE) for PNG chunks.
  var CRC_TABLE = null;
  function crc32(buf) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Int32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE[n] = c;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  // Stamp a DPI value into a PNG (pHYs chunk, pixels per metre) so a print
  // shop reads the file at the intended physical size instead of guessing
  // 96 DPI. Accepts a Uint8Array/Buffer, returns a Uint8Array. In the
  // browser pass the bytes of canvas.toBlob(); in Node, a Buffer from fs.
  function setPngDpi(png, dpi) {
    var bytes = png instanceof Uint8Array ? png : new Uint8Array(png);
    if (bytes.length < 8 || bytes[0] !== 0x89 || bytes[1] !== 0x50) {
      throw new Error('photogrid: not a PNG file');
    }
    var ppm = Math.round(dpi / 0.0254);
    var data = new Uint8Array(9);
    var view = new DataView(data.buffer);
    view.setUint32(0, ppm);
    view.setUint32(4, ppm);
    data[8] = 1; // unit: metre
    var type = new Uint8Array([0x70, 0x48, 0x59, 0x73]); // 'pHYs'
    var crcInput = new Uint8Array(13);
    crcInput.set(type, 0);
    crcInput.set(data, 4);
    var crc = crc32(crcInput);
    var chunk = new Uint8Array(21);
    var cview = new DataView(chunk.buffer);
    cview.setUint32(0, 9);
    chunk.set(type, 4);
    chunk.set(data, 8);
    cview.setUint32(17, crc);
    // Insert after the IHDR chunk (8-byte signature + 25-byte IHDR chunk).
    var ihdrEnd = 8 + 4 + 4 + 13 + 4;
    var out = new Uint8Array(bytes.length + chunk.length);
    out.set(bytes.subarray(0, ihdrEnd), 0);
    out.set(chunk, ihdrEnd);
    out.set(bytes.subarray(ihdrEnd), ihdrEnd + chunk.length);
    return out;
  }

  // SVG sheet for print shops and the CLI.
  // The photo is embedded once in <defs> and reused with <use> per cell,
  // so a 30-photo sheet is roughly the size of one photo, not thirty.
  // Pass inlineImages: true for the old behaviour (one <image> per cell).
  function sheetSVG(cfg) {
    var lay = cfg.layout;
    var img = cfg.imageDataUri || '';
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + lay.sheetW + 'mm" height="' + lay.sheetH + 'mm" viewBox="0 0 ' + lay.sheetW + ' ' + lay.sheetH + '">');
    parts.push('<desc>photogrid ' + VERSION + ' sheet: ' + lay.specLabel + ' ' + lay.specW + ' x ' + lay.specH + ' mm, ' + lay.count + ' per ' + lay.sheetLabel + ' sheet.</desc>');
    parts.push('<rect width="' + lay.sheetW + '" height="' + lay.sheetH + '" fill="#ffffff"/>');
    var placement = null;
    if (img) {
      // The image rectangle is the same for every cell (same source, same
      // cell size), so the <defs> copy uses the first cell's numbers.
      placement = cellImagePlacement(lay, lay.cells[0] || { x: 0, y: 0, w: lay.cellW, h: lay.cellH }, cfg.srcW || 1, cfg.srcH || 1, cfg.zoom, cfg.ox, cfg.oy);
      if (!cfg.inlineImages) {
        parts.push('<defs><image id="pg-photo" x="0" y="0" width="' + round(placement.w, 3) + '" height="' + round(placement.h, 3) + '" preserveAspectRatio="none" href="' + img + '" xlink:href="' + img + '"/></defs>');
      }
    }
    lay.cells.forEach(function (cell, i) {
      var id = 'c' + i;
      parts.push('<clipPath id="' + id + '"><rect x="' + round(cell.x, 3) + '" y="' + round(cell.y, 3) + '" width="' + round(cell.w, 3) + '" height="' + round(cell.h, 3) + '"/></clipPath>');
      if (img) {
        // Placement is per cell: a turned cell's transform is built
        // around that cell's own centre, not the first cell's.
        var p = cellImagePlacement(lay, cell, cfg.srcW || 1, cfg.srcH || 1, cfg.zoom, cfg.ox, cfg.oy);
        if (cfg.inlineImages) {
          if (p.rotated) {
            parts.push('<g clip-path="url(#' + id + ')" transform="translate(' + round(p.cx, 3) + ' ' + round(p.cy, 3) + ') rotate(90)"><image x="' + round(p.x, 3) + '" y="' + round(p.y, 3) + '" width="' + round(p.w, 3) + '" height="' + round(p.h, 3) + '" preserveAspectRatio="none" xlink:href="' + img + '"/></g>');
          } else {
            parts.push('<image clip-path="url(#' + id + ')" x="' + round(cell.x + p.x, 3) + '" y="' + round(cell.y + p.y, 3) + '" width="' + round(p.w, 3) + '" height="' + round(p.h, 3) + '" preserveAspectRatio="none" xlink:href="' + img + '"/>');
          }
        } else if (p.rotated) {
          parts.push('<g clip-path="url(#' + id + ')"><g transform="translate(' + round(p.cx, 3) + ' ' + round(p.cy, 3) + ') rotate(90)"><use href="#pg-photo" xlink:href="#pg-photo" x="' + round(p.x, 3) + '" y="' + round(p.y, 3) + '"/></g></g>');
        } else {
          // The clip goes on a wrapping <g>, not on the <use> itself:
          // a clip-path on a <use> is applied in the use's local
          // coordinates (before its x/y offset), so every cell after
          // the first would be clipped away to nothing.
          parts.push('<g clip-path="url(#' + id + ')"><use href="#pg-photo" xlink:href="#pg-photo" x="' + round(cell.x + p.x, 3) + '" y="' + round(cell.y + p.y, 3) + '"/></g>');
        }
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
    VERSION: VERSION,
    SPECS: SPECS,
    SHEETS: SHEETS,
    MM_PER_INCH: MM_PER_INCH,
    mmToPx: mmToPx,
    pxToMm: pxToMm,
    computeLayout: computeLayout,
    headGuide: headGuide,
    coverRect: coverRect,
    cellImagePlacement: cellImagePlacement,
    pixelsNeeded: pixelsNeeded,
    cropMarks: cropMarks,
    imageSize: imageSize,
    crc32: crc32,
    setPngDpi: setPngDpi,
    sheetSVG: sheetSVG
  };
});
