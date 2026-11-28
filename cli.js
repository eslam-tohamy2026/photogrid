#!/usr/bin/env node
/* photogrid CLI - print-ready photo sheets as SVG, sized in millimetres. No dependencies. */
'use strict';
var fs = require('fs');
var path = require('path');
var P = require('./app.js');

var HELP = [
  'photogrid - print-ready photo sheets, measured in millimetres',
  '',
  'Usage: node cli.js <photo.jpg> [options]',
  '',
  'Options:',
  '  --spec <id>        us | schengen | egypt | canada | china | india | japan | australia | custom',
  '  --size <w>x<h>     custom photo size in mm, e.g. 35x45',
  '  --sheet <id>       4x6 | 5x7 | a4 | a5 | letter',
  '  --sheet-size <w>x<h>  custom sheet size in mm',
  '  --dpi <n>          300 (default) or 600',
  '  --gap <mm>         space between photos (default 2)',
  '  --margin <mm>      paper margin for crop marks (default 4)',
  '  --zoom <n>         zoom into the photo, 1 = fill the cell',
  '  --ox <n> --oy <n>  pan, -1 to 1',
  '  --no-marks         no crop marks',
  '  --cut              draw a thin cut line around each photo',
  '  --out <file.svg>   write the sheet',
  '  --matrix           show how many fit on every sheet for this size',
  '  --json             machine readable summary',
  '  --help, --version',
  '',
  'Exit codes: 0 ok, 1 photo too small for the chosen DPI, 2 usage error.'
].join('\n');

function val(argv, name) { var i = argv.indexOf(name); return i === -1 ? null : argv[i + 1]; }
function size(str) {
  if (!str) return null;
  var m = String(str).match(/^([\d.]+)\s*[x*]\s*([\d.]+)$/i);
  return m ? { w: parseFloat(m[1]), h: parseFloat(m[2]) } : null;
}
function mime(file) {
  var ext = path.extname(file).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}
function jpegSize(buf) {
  var i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xFF) { i++; continue; }
    var marker = buf[i + 1];
    var len = buf.readUInt16BE(i + 2);
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}
function pngSize(buf) {
  if (buf.slice(1, 4).toString() !== 'PNG') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function main(argv) {
  if (!argv.length || argv.indexOf('--help') !== -1 || argv.indexOf('-h') !== -1) {
    process.stdout.write(HELP + '\n');
    return 0;
  }
  if (argv.indexOf('--version') !== -1) { process.stdout.write('photogrid 1.0.0\n'); return 0; }

  var takesValue = ['--spec', '--size', '--sheet', '--sheet-size', '--dpi', '--gap', '--margin', '--zoom', '--ox', '--oy', '--out'];
  var positional = [];
  for (var k = 0; k < argv.length; k++) {
    if (takesValue.indexOf(argv[k]) !== -1) { k++; continue; }
    if (argv[k].charAt(0) !== '-') positional.push(argv[k]);
  }
  var file = positional[0];
  if (!file || !fs.existsSync(file)) { process.stderr.write('photogrid: no such file: ' + (file || '(none)') + '\n'); return 2; }

  var buf = fs.readFileSync(file);
  var dims = path.extname(file).toLowerCase() === '.png' ? pngSize(buf) : jpegSize(buf);
  if (!dims) { process.stderr.write('photogrid: could not read the image size of ' + file + '\n'); return 2; }

  var specId = val(argv, '--spec') || 'schengen';
  var spec = P.SPECS[specId] || P.SPECS.custom;
  var custom = size(val(argv, '--size'));
  var specW = custom ? custom.w : spec.w;
  var specH = custom ? custom.h : spec.h;
  var sheetCustom = size(val(argv, '--sheet-size'));
  var sheetId = val(argv, '--sheet') || 'a4';
  var dpi = Number(val(argv, '--dpi')) || 300;
  var gap = val(argv, '--gap') != null ? Number(val(argv, '--gap')) : 2;
  var margin = val(argv, '--margin') != null ? Number(val(argv, '--margin')) : 4;
  var zoom = Number(val(argv, '--zoom')) || 1;
  var ox = Number(val(argv, '--ox')) || 0;
  var oy = Number(val(argv, '--oy')) || 0;

  var layout = P.computeLayout({
    spec: specId, specW: specW, specH: specH, sheet: sheetId,
    sheetW: sheetCustom ? sheetCustom.w : null, sheetH: sheetCustom ? sheetCustom.h : null,
    gap: gap, margin: margin
  });
  var need = P.pixelsNeeded(layout.cellW, layout.cellH, dpi);
  var enough = dims.w >= need.w && dims.h >= need.h;

  if (argv.indexOf('--matrix') !== -1) {
    var lines = ['photos per sheet for ' + specW + ' x ' + specH + ' mm:'];
    Object.keys(P.SHEETS).forEach(function (id) {
      var s = P.SHEETS[id];
      var l = P.computeLayout({ spec: specId, specW: specW, specH: specH, sheet: id, gap: gap, margin: margin });
      lines.push('  ' + (s.label + '            ').slice(0, 14) + l.count + '  (' + l.cols + ' x ' + l.rows + (l.rotated ? ', turned 90' : '') + ')');
    });
    process.stdout.write(lines.join('\n') + '\n');
  }

  var outPath = val(argv, '--out');
  var dataUri = 'data:' + mime(file) + ';base64,' + buf.toString('base64');
  if (outPath) {
    var svg = P.sheetSVG({
      layout: layout, imageDataUri: dataUri, srcW: dims.w, srcH: dims.h,
      zoom: zoom, ox: ox, oy: oy, marks: argv.indexOf('--no-marks') === -1, cutLines: argv.indexOf('--cut') !== -1
    });
    fs.writeFileSync(outPath, svg, 'utf8');
  }

  var summary = {
    file: file,
    photo: dims,
    spec: specId,
    sizeMm: { w: specW, h: specH },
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

  if (argv.indexOf('--json') !== -1) {
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
  } else if (argv.indexOf('--matrix') === -1) {
    process.stdout.write(
      file + '  ' + dims.w + ' x ' + dims.h + ' px\n' +
      '  ' + specW + ' x ' + specH + ' mm on ' + layout.sheetLabel + ' (' + layout.sheetW + ' x ' + layout.sheetH + ' mm)\n' +
      '  ' + layout.count + ' per sheet (' + layout.cols + ' x ' + layout.rows + (layout.rotated ? ', turned 90 degrees' : '') + ')\n' +
      '  needs ' + need.w + ' x ' + need.h + ' px at ' + dpi + ' DPI: ' + (enough ? 'photo is big enough' : 'PHOTO IS TOO SMALL, it will look soft') + '\n' +
      (outPath ? '  wrote ' + outPath + '\n' : '')
    );
  }

  return enough ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
