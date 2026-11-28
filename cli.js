#!/usr/bin/env node
/* photogrid CLI 2.0.0 - print-ready photo sheets as SVG, sized in millimetres. No dependencies. */
'use strict';
var fs = require('fs');
var path = require('path');
var P = require('./app.js');

var HELP = [
  'photogrid ' + P.VERSION + ' - print-ready photo sheets, measured in millimetres',
  '',
  'Usage: node cli.js <photo.jpg> [options]',
  '',
  'Photo specs (checked against the issuing authority, 28 Nov 2026):',
  '  us schengen uk egypt canada china india japan australia',
  '  newzealand turkey brazil uae custom',
  '  Japan visa is a square 45x45 mm photo; the UK takes a smaller head',
  '  (29-34 mm) than Schengen (32-36 mm) in the same 35x45 frame.',
  '',
  'Options:',
  '  --spec <id>        one of the specs above (default schengen)',
  '  --size <w>x<h>     custom photo size in mm, e.g. 35x45 (with --spec custom only)',
  '  --sheet <id>       4x6 | 10x15 | 5x7 | a4 | a5 | letter | custom',
  '  --sheet-size <w>x<h>  custom paper in mm (with --sheet custom only)',
  '  --dpi <n>          72-1200, default 300',
  '  --gap <mm>         space between photos, 0-50 (default 2)',
  '  --margin <mm>      paper margin for crop marks, 0-50 (default 4)',
  '  --zoom <n>         zoom into the photo, 1 = fill the cell (0.5-5)',
  '  --ox <n> --oy <n>  pan, -1 to 1',
  '  --no-marks         no crop marks',
  '  --cut              draw a thin cut line around each photo',
  '  --no-rotate        never turn the photo 90 degrees to fit more on a sheet',
  '  --inline-images    embed the photo once per cell in the SVG (larger file;',
  '                     default embeds it once and reuses it, same print)',
  '  --out <file.svg>   write the sheet',
  '  --matrix           show how many fit on every sheet for this size',
  '  --json             machine readable summary (includes the matrix when --matrix is set)',
  '  --help, --version',
  '',
  'Exit codes: 0 ok, 1 photo too small for the chosen DPI, 2 usage error.',
  'Reads JPEG, PNG, WebP, GIF and BMP. JPEG EXIF orientation is honoured.'
].join('\n');

function fail(msg) { process.stderr.write('photogrid: ' + msg + '\n'); return 2; }
function val(argv, name) { var i = argv.indexOf(name); return i === -1 ? null : argv[i + 1]; }
function size(str) {
  if (!str) return null;
  var m = String(str).match(/^([\d.]+)\s*[x*]\s*([\d.]+)$/i);
  return m ? { w: parseFloat(m[1]), h: parseFloat(m[2]) } : null;
}
function num(argv, name, def) {
  var raw = val(argv, name);
  if (raw == null) return def;
  var n = Number(raw);
  return isFinite(n) ? n : NaN;
}

function main(argv) {
  if (!argv.length || argv.indexOf('--help') !== -1 || argv.indexOf('-h') !== -1) {
    process.stdout.write(HELP + '\n');
    return 0;
  }
  if (argv.indexOf('--version') !== -1) { process.stdout.write('photogrid ' + P.VERSION + '\n'); return 0; }

  var takesValue = ['--spec', '--size', '--sheet', '--sheet-size', '--dpi', '--gap', '--margin', '--zoom', '--ox', '--oy', '--out'];
  var positional = [];
  for (var k = 0; k < argv.length; k++) {
    if (takesValue.indexOf(argv[k]) !== -1) { k++; continue; }
    if (argv[k].charAt(0) === '-') {
      if (['--no-marks', '--cut', '--matrix', '--json', '--no-rotate', '--inline-images'].indexOf(argv[k]) === -1) {
        return fail('unknown option: ' + argv[k] + ' (see --help)');
      }
      continue;
    }
    positional.push(argv[k]);
  }
  var file = positional[0];
  if (!file || !fs.existsSync(file)) { return fail('no such file: ' + (file || '(none)')); }
  if (positional.length > 1) { return fail('only one photo at a time: ' + positional.slice(1).join(', ')); }

  var buf;
  try { buf = fs.readFileSync(file); } catch (e) { return fail('could not read ' + file + ': ' + e.message); }
  var dims = P.imageSize(buf);
  if (!dims) { return fail('could not read the image size of ' + file + ' (JPEG, PNG, WebP, GIF or BMP expected)'); }

  var specId = val(argv, '--spec') || 'schengen';
  if (!P.SPECS[specId]) {
    return fail('unknown spec: ' + specId + ' (see --help for the list)');
  }
  var spec = P.SPECS[specId];
  var custom = size(val(argv, '--size'));
  if (val(argv, '--size') != null && !custom) { return fail('--size must look like 35x45 (width x height in mm)'); }
  if (custom && specId !== 'custom') { return fail('--size only works with --spec custom; ' + specId + ' is fixed at ' + spec.w + ' x ' + spec.h + ' mm'); }
  var specW = custom ? custom.w : spec.w;
  var specH = custom ? custom.h : spec.h;
  if (specW < 5 || specW > 300 || specH < 5 || specH > 300) {
    return fail('photo size must be between 5 and 300 mm on each side');
  }

  var sheetId = val(argv, '--sheet') || 'a4';
  if (!P.SHEETS[sheetId]) {
    return fail('unknown sheet: ' + sheetId + ' (4x6, 10x15, 5x7, a4, a5, letter, custom)');
  }
  var sheetCustom = size(val(argv, '--sheet-size'));
  if (val(argv, '--sheet-size') != null && !sheetCustom) { return fail('--sheet-size must look like 210x297 (width x height in mm)'); }
  if (sheetCustom && sheetId !== 'custom') { return fail('--sheet-size only works with --sheet custom'); }
  var sheet = P.SHEETS[sheetId];
  var sheetW = sheetCustom ? sheetCustom.w : sheet.w;
  var sheetH = sheetCustom ? sheetCustom.h : sheet.h;
  if (sheetW < 20 || sheetW > 1000 || sheetH < 20 || sheetH > 1000) {
    return fail('paper size must be between 20 and 1000 mm on each side');
  }

  var dpi = num(argv, '--dpi', 300);
  if (!isFinite(dpi) || Math.round(dpi) !== dpi || dpi < 72 || dpi > 1200) {
    return fail('--dpi must be a whole number between 72 and 1200');
  }
  var gap = num(argv, '--gap', 2);
  var margin = num(argv, '--margin', 4);
  if (!isFinite(gap) || gap < 0 || gap > 50) { return fail('--gap must be between 0 and 50 mm'); }
  if (!isFinite(margin) || margin < 0 || margin > 50) { return fail('--margin must be between 0 and 50 mm'); }
  var zoom = num(argv, '--zoom', 1);
  if (!isFinite(zoom) || zoom < 0.5 || zoom > 5) { return fail('--zoom must be between 0.5 and 5'); }
  var ox = num(argv, '--ox', 0);
  var oy = num(argv, '--oy', 0);
  if (!isFinite(ox) || ox < -1 || ox > 1) { return fail('--ox must be between -1 and 1'); }
  if (!isFinite(oy) || oy < -1 || oy > 1) { return fail('--oy must be between -1 and 1'); }

  var allowRotate = argv.indexOf('--no-rotate') === -1;
  var layout = P.computeLayout({
    spec: specId, specW: specW, specH: specH, sheet: sheetId,
    sheetW: sheetW, sheetH: sheetH,
    gap: gap, margin: margin, allowRotate: allowRotate
  });
  var need = P.pixelsNeeded(layout.cellW, layout.cellH, dpi);
  var enough = dims.w >= need.w && dims.h >= need.h;

  var matrix = null;
  if (argv.indexOf('--matrix') !== -1) {
    matrix = {};
    Object.keys(P.SHEETS).forEach(function (id) {
      var s = P.SHEETS[id];
      var l = P.computeLayout({ spec: specId, specW: specW, specH: specH, sheet: id, gap: gap, margin: margin, allowRotate: allowRotate });
      matrix[id] = { label: s.label, count: l.count, cols: l.cols, rows: l.rows, rotated: l.rotated };
    });
  }

  var outPath = val(argv, '--out');
  var mime = dims.format === 'png' ? 'image/png' : dims.format === 'webp' ? 'image/webp' : dims.format === 'gif' ? 'image/gif' : dims.format === 'bmp' ? 'image/bmp' : 'image/jpeg';
  var dataUri = 'data:' + mime + ';base64,' + buf.toString('base64');
  if (outPath) {
    var svg = P.sheetSVG({
      layout: layout, imageDataUri: dataUri, srcW: dims.w, srcH: dims.h,
      zoom: zoom, ox: ox, oy: oy, marks: argv.indexOf('--no-marks') === -1,
      cutLines: argv.indexOf('--cut') !== -1,
      inlineImages: argv.indexOf('--inline-images') !== -1
    });
    try { fs.writeFileSync(outPath, svg, 'utf8'); }
    catch (e) { return fail('could not write ' + outPath + ': ' + e.message); }
  }

  var summary = {
    file: file,
    photo: { w: dims.w, h: dims.h },
    spec: specId,
    sizeMm: { w: specW, h: specH },
    headMm: spec.headMin == null ? null : { min: spec.headMin, max: spec.headMax },
    sheet: sheetId,
    sheetMm: { w: layout.sheetW, h: layout.sheetH },
    dpi: dpi,
    perSheet: layout.count,
    grid: layout.cols + 'x' + layout.rows,
    rotated: layout.rotated,
    neededPx: need,
    resolutionOk: enough,
    output: outPath || null
  };
  if (matrix) summary.matrix = matrix;

  if (argv.indexOf('--json') !== -1) {
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
  } else if (matrix) {
    var lines = ['photos per sheet for ' + specW + ' x ' + specH + ' mm:'];
    Object.keys(matrix).forEach(function (id) {
      var m = matrix[id];
      lines.push('  ' + (m.label + '            ').slice(0, 14) + m.count + '  (' + m.cols + ' x ' + m.rows + (m.rotated ? ', turned 90' : '') + ')');
    });
    process.stdout.write(lines.join('\n') + '\n');
  } else {
    process.stdout.write(
      file + '  ' + dims.w + ' x ' + dims.h + ' px\n' +
      '  ' + specW + ' x ' + specH + ' mm on ' + layout.sheetLabel + ' (' + layout.sheetW + ' x ' + layout.sheetH + ' mm)\n' +
      '  ' + layout.count + ' per sheet (' + layout.cols + ' x ' + layout.rows + (layout.rotated ? ', turned 90 degrees' : '') + ')\n' +
      '  needs ' + need.w + ' x ' + need.h + ' px at ' + dpi + ' DPI: ' + (enough ? 'photo is big enough' : 'PHOTO IS TOO SMALL, it will look soft') + '\n' +
      (outPath ? '  wrote ' + outPath + '\n' : '')
    );
  }
  if (outPath && !enough) {
    process.stderr.write('photogrid: warning: the sheet was written, but the photo is too small for ' + dpi + ' DPI and will look soft\n');
  }

  return enough ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
