'use strict';
var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var cp = require('child_process');
var P = require('./app.js');

var tests = [];
function test(name, fn) { tests.push([name, fn]); }

// The VM's /tmp is a small tmpfs shared with other workers, so tests use a
// scratch directory inside the repo and remove it afterwards.
var tmpDir = path.join(__dirname, '.test-tmp');
function scratch(name) {
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);
  return path.join(tmpDir, name);
}

test('millimetres to pixels at 300 DPI', function () {
  assert.equal(Math.round(P.mmToPx(25.4, 300)), 300);
  assert.equal(Math.round(P.mmToPx(35, 300)), 413);
  assert.equal(Math.round(P.mmToPx(45, 300)), 531);
  assert.equal(Math.round(P.pxToMm(300, 300)), 25);
});

test('A4 fits 30 Schengen photos in a 5x6 grid', function () {
  var l = P.computeLayout({ spec: 'schengen', sheet: 'a4', gap: 2, margin: 4 });
  assert.equal(l.count, 30);
  assert.equal(l.cols, 5);
  assert.equal(l.rows, 6);
  assert.equal(l.rotated, false);
  assert.equal(l.cellW, 35);
  assert.equal(l.cellH, 45);
});

test('a 4x6 print fits two 2x2 inch photos', function () {
  var l = P.computeLayout({ spec: 'us', sheet: '4x6', gap: 2, margin: 4 });
  assert.equal(l.count, 2);
  assert.equal(l.cols, 2);
  assert.equal(l.rows, 1);
});

test('cells stay inside the paper', function () {
  var l = P.computeLayout({ spec: 'egypt', sheet: 'a4', gap: 3, margin: 5 });
  l.cells.forEach(function (c) {
    assert.ok(c.x >= 0 && c.y >= 0, 'starts inside');
    assert.ok(c.x + c.w <= l.sheetW + 0.001, 'ends inside horizontally');
    assert.ok(c.y + c.h <= l.sheetH + 0.001, 'ends inside vertically');
  });
});

test('rotation can be switched off', function () {
  var auto = P.computeLayout({ spec: 'canada', sheet: 'a5' });
  var fixed = P.computeLayout({ spec: 'canada', sheet: 'a5', allowRotate: false });
  assert.ok(fixed.count <= auto.count);
  assert.equal(fixed.rotated, false);
  assert.equal(fixed.cellW, 50);
});

test('a gap of zero still separates the cells', function () {
  var l = P.computeLayout({ spec: 'schengen', sheet: 'a4', gap: 0, margin: 0 });
  assert.ok(l.cells[0].x + l.cells[0].w <= l.cells[1].x);
});

test('computeLayout rejects nonsense sizes', function () {
  assert.throws(function () { P.computeLayout({ spec: 'custom', specW: 0, specH: 45, sheet: 'a4' }); });
  assert.throws(function () { P.computeLayout({ spec: 'custom', specW: -5, specH: 45, sheet: 'a4' }); });
  assert.throws(function () { P.computeLayout({ spec: 'schengen', sheet: 'a4', sheetW: 0, sheetH: 100 }); });
});

test('cover crop fills a square cell from a portrait photo', function () {
  var r = P.coverRect(100, 200, 50, 50, 1, 0, 0);
  assert.equal(r.scale, 0.5);
  assert.equal(r.w, 50);
  assert.equal(r.h, 100);
  assert.equal(r.x, 0);
  assert.equal(r.y, -25);
});

test('zoom and pan move the crop', function () {
  var r = P.coverRect(100, 200, 50, 50, 2, 1, -1);
  assert.equal(r.w, 100);
  assert.equal(r.h, 200);
  assert.equal(r.x, 0);
  assert.equal(r.y, -150);
});

test('pixels needed for a spec at a DPI', function () {
  assert.deepEqual(P.pixelsNeeded(35, 45, 300), { w: 413, h: 531 });
  assert.deepEqual(P.pixelsNeeded(50.8, 50.8, 600), { w: 1200, h: 1200 });
});

test('crop marks are eight short segments around a cell', function () {
  var m = P.cropMarks({ x: 10, y: 10, w: 35, h: 45 }, 3, 1);
  assert.equal(m.length, 8);
  m.forEach(function (seg) { assert.equal(seg.length, 2); });
});

test('Japan visa is a square 45x45 photo, not 35x45', function () {
  var s = P.SPECS.japan;
  assert.equal(s.w, 45);
  assert.equal(s.h, 45);
  assert.equal(s.headMin, 32);
  assert.equal(s.headMax, 36);
});

test('the UK takes a smaller head than Schengen in the same frame', function () {
  assert.deepEqual([P.SPECS.uk.w, P.SPECS.uk.h], [35, 45]);
  assert.deepEqual([P.SPECS.uk.headMin, P.SPECS.uk.headMax], [29, 34]);
  assert.deepEqual([P.SPECS.schengen.headMin, P.SPECS.schengen.headMax], [32, 36]);
});

test('Egypt publishes no head-size rule, so there is no head band to draw', function () {
  assert.equal(P.SPECS.egypt.headMin, null);
  assert.equal(P.headGuide(P.SPECS.egypt), null);
  assert.equal(P.SPECS.egypt.w, 40);
  assert.equal(P.SPECS.egypt.h, 60);
});

test('every preset has a sane size and a head rule or an explicit null', function () {
  Object.keys(P.SPECS).forEach(function (id) {
    var s = P.SPECS[id];
    assert.ok(s.w >= 5 && s.w <= 300 && s.h >= 5 && s.h <= 300, id + ' size');
    if (s.headMin != null) {
      assert.ok(s.headMin < s.headMax, id + ' head band');
      assert.ok(s.headMax <= s.h, id + ' head fits in the photo');
    }
  });
  ['uk', 'newzealand', 'turkey', 'brazil', 'uae'].forEach(function (id) {
    assert.ok(P.SPECS[id], id + ' preset exists');
  });
  assert.deepEqual([P.SHEETS['10x15'].w, P.SHEETS['10x15'].h], [150, 100]);
});

test('head guide puts the Schengen head in the 32-36 mm band', function () {
  var g = P.headGuide(P.SPECS.schengen);
  assert.equal(g.chinY, 40.5);
  assert.equal(g.topMinY, 4.5);   // largest allowed head starts 4.5 mm down
  assert.equal(g.topMaxY, 8.5);   // smallest allowed head starts 8.5 mm down
  assert.ok(g.eyeY > g.crownY && g.eyeY < g.chinY);
  var china = P.headGuide(P.SPECS.china);
  assert.equal(china.crownY, 4);  // China pins the crown 3-5 mm from the top
  assert.ok(china.chinY <= 48 - 7); // chin at least 7 mm from the bottom
});

test('a turned cell places the photo rotated 90 degrees, portrait inside landscape', function () {
  var l = P.computeLayout({ spec: 'egypt', sheet: '4x6', gap: 2, margin: 4 });
  assert.equal(l.rotated, true);
  assert.equal(l.cellW, 60);
  assert.equal(l.cellH, 40);
  var p = P.cellImagePlacement(l, l.cells[0], 900, 1200, 1, 0, 0);
  assert.equal(p.rotated, true);
  assert.equal(p.angle, 90);
  // the drawn image is a portrait 45 x 60 mm rect centred on the cell
  assert.equal(p.w, 45);
  assert.equal(p.h, 60);
  assert.equal(p.x, -22.5);
  assert.equal(p.y, -30);
  // ...and it covers the whole landscape cell once rotated (the excess
  // is clipped by the cell's clip path, as in the unturned case)
  assert.ok(p.x <= -l.cellH / 2 + 0.001 && p.x + p.w >= l.cellH / 2 - 0.001);
  assert.ok(p.y <= -l.cellW / 2 + 0.001 && p.y + p.h >= l.cellW / 2 - 0.001);
});

test('an unturned cell places the photo upright in cell coordinates', function () {
  var l = P.computeLayout({ spec: 'schengen', sheet: 'a4', gap: 2, margin: 4 });
  var p = P.cellImagePlacement(l, l.cells[0], 900, 1200, 1, 0, 0);
  assert.equal(p.rotated, false);
  assert.equal(p.angle, 0);
  // 900x1200 into a 35x45 mm cell: 35 mm wide, 46.67 mm tall, centred
  assert.equal(p.w, 35);
  assert.ok(Math.abs(p.h - 46.67) < 0.01);
  assert.equal(p.x, 0);
  assert.ok(Math.abs(p.y - (-0.83)) < 0.01);
});

test('SVG sheet has the right physical size and one cell per photo', function () {
  var l = P.computeLayout({ spec: 'schengen', sheet: 'a4', gap: 2, margin: 4 });
  var svg = P.sheetSVG({ layout: l, imageDataUri: 'data:image/jpeg;base64,AAAA', srcW: 900, srcH: 1200 });
  assert.ok(svg.indexOf('width="210mm"') !== -1);
  assert.ok(svg.indexOf('height="297mm"') !== -1);
  var clips = svg.match(/<clipPath/g) || [];
  assert.equal(clips.length, 30);
});

test('SVG embeds the photo once and reuses it, so a 30-photo sheet stays small', function () {
  var l = P.computeLayout({ spec: 'schengen', sheet: 'a4', gap: 2, margin: 4 });
  var uri = 'data:image/jpeg;base64,' + Buffer.alloc(90000, 65).toString('base64');
  var svg = P.sheetSVG({ layout: l, imageDataUri: uri, srcW: 900, srcH: 1200 });
  assert.equal((svg.match(/<image/g) || []).length, 1);
  assert.equal((svg.match(/<use/g) || []).length, 30);
  assert.ok(svg.indexOf('base64') !== -1);
  // the clip-path lives on a wrapping <g>, never on the <use> itself:
  // a clip on a <use> is applied before its x/y offset, which clips
  // every cell after the first away to nothing in Chromium
  assert.equal((svg.match(/<use clip-path/g) || []).length, 0);
  assert.equal((svg.match(/<g clip-path/g) || []).length, 30);
  // one copy of the photo in the defs (href + xlink:href), not one per cell
  assert.equal(svg.split('base64,' + Buffer.alloc(90000, 65).toString('base64')).length - 1, 2);
  assert.ok(svg.length < 400000, 'sheet is ' + svg.length + ' bytes, was ~3.9 MB with one copy per cell');
  var inline = P.sheetSVG({ layout: l, imageDataUri: uri, srcW: 900, srcH: 1200, inlineImages: true });
  assert.equal((inline.match(/<image/g) || []).length, 30);
  assert.equal((inline.match(/<use/g) || []).length, 0);
});

test('SVG of a turned layout rotates the photo inside each cell', function () {
  var l = P.computeLayout({ spec: 'egypt', sheet: '4x6', gap: 2, margin: 4 });
  assert.equal(l.rotated, true);
  var svg = P.sheetSVG({ layout: l, imageDataUri: 'data:image/jpeg;base64,AAAA', srcW: 900, srcH: 1200 });
  assert.ok(svg.indexOf('rotate(90)') !== -1);
  assert.equal((svg.match(/rotate\(90\)/g) || []).length, 4);
  // every cell's photo is centred on that cell, not on the first one
  var centres = (svg.match(/translate\([\d.]+ [\d.]+\) rotate\(90\)/g) || []);
  assert.equal(centres.length, 4);
  assert.equal(new Set(centres).size, 4);
  assert.ok(centres.indexOf('translate(45.2 29.8) rotate(90)') !== -1);
  assert.ok(centres.indexOf('translate(107.2 71.8) rotate(90)') !== -1);
});

test('SVG can drop the crop marks', function () {
  var l = P.computeLayout({ spec: 'us', sheet: '4x6' });
  var withMarks = P.sheetSVG({ layout: l, imageDataUri: 'data:image/jpeg;base64,AAAA', srcW: 900, srcH: 1200 });
  var without = P.sheetSVG({ layout: l, imageDataUri: 'data:image/jpeg;base64,AAAA', srcW: 900, srcH: 1200, marks: false });
  assert.ok((withMarks.match(/<line/g) || []).length > 0);
  assert.equal((without.match(/<line/g) || []).length, 0);
});

test('imageSize reads JPEG, PNG, WebP, GIF and BMP', function () {
  var jpg = fs.readFileSync(path.join(__dirname, 'samples/sample-portrait.jpg'));
  assert.deepEqual(P.imageSize(jpg), { w: 900, h: 1200, format: 'jpeg', orientation: 1 });
  var png = fs.readFileSync(path.join(__dirname, 'docs/screenshot.png'));
  assert.equal(P.imageSize(png).w, 1280);
  assert.equal(P.imageSize(png).h, 720);
  assert.equal(P.imageSize(png).format, 'png');
  // minimal WebP (extended, VP8X): 200 x 100.
  // RIFF size, WEBP, VP8X chunk (10 bytes: flags, 3 reserved, w-1, h-1).
  var webp = Buffer.concat([
    Buffer.from('RIFF', 'ascii'), Buffer.from([22, 0, 0, 0]), Buffer.from('WEBPVP8X', 'ascii'),
    Buffer.from([10, 0, 0, 0]),
    Buffer.from([0, 0, 0, 0, 199, 0, 0, 99, 0, 0])
  ]);
  assert.deepEqual(P.imageSize(webp), { w: 200, h: 100, format: 'webp' });
  // minimal WebP (lossless, VP8L): 200 x 100. Signature 0x2F, then 14-bit
  // width-1 and height-1 packed little-endian.
  var webpL = Buffer.concat([
    Buffer.from('RIFF', 'ascii'), Buffer.from([21, 0, 0, 0]), Buffer.from('WEBPVP8L', 'ascii'),
    Buffer.from([9, 0, 0, 0]),
    Buffer.from([0x2F, 199, 192, 24, 0])
  ]);
  assert.deepEqual(P.imageSize(webpL), { w: 200, h: 100, format: 'webp' });
  // minimal GIF89a: 320 x 240
  var gif = Buffer.concat([Buffer.from('GIF89a', 'ascii'), Buffer.from([0x40, 0x01, 0xF0, 0x00, 0, 0, 0])]);
  assert.deepEqual(P.imageSize(gif), { w: 320, h: 240, format: 'gif' });
  // minimal BMP header: 640 x 480
  var bmp = Buffer.alloc(26);
  bmp.write('BM', 0, 'ascii');
  bmp.writeInt32LE(640, 18);
  bmp.writeInt32LE(480, 22);
  assert.deepEqual(P.imageSize(bmp), { w: 640, h: 480, format: 'bmp' });
  assert.equal(P.imageSize(Buffer.from('hello world, not an image')), null);
});

test('imageSize applies JPEG EXIF orientation', function () {
  var jpg = fs.readFileSync(path.join(__dirname, 'samples/sample-portrait.jpg'));
  // Build an APP1 EXIF segment declaring orientation 6 (rotate 90 CW)
  // and splice it in right after the SOI marker.
  var tiff = Buffer.concat([
    Buffer.from('Exif\0\0', 'ascii'),
    Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00]), // little-endian, IFD at 8
    Buffer.from([0x01, 0x00]),                                       // 1 entry
    Buffer.from([0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00]),
    Buffer.from([0x00, 0x00, 0x00, 0x00])
  ]);
  var app1 = Buffer.alloc(4);
  app1[0] = 0xFF; app1[1] = 0xE1;
  app1.writeUInt16BE(tiff.length + 2, 2);
  var rotated = Buffer.concat([jpg.slice(0, 2), app1, tiff, jpg.slice(2)]);
  var dims = P.imageSize(rotated);
  assert.equal(dims.w, 1200);
  assert.equal(dims.h, 900);
  assert.equal(dims.orientation, 6);
});

test('setPngDpi stamps 300 DPI into a PNG with a valid pHYs chunk', function () {
  // 1x1 transparent PNG
  var png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
  var stamped = Buffer.from(P.setPngDpi(png, 300));
  assert.ok(stamped.length > png.length);
  var idx = stamped.indexOf(Buffer.from('pHYs', 'ascii'));
  assert.ok(idx > 0, 'pHYs chunk present');
  var ppm = stamped.readUInt32BE(idx + 4);
  assert.equal(ppm, 11811); // 300 DPI in pixels per metre
  assert.equal(stamped[idx + 12], 1); // unit: metre
  // CRC over type + data must match the stored CRC
  var stored = stamped.readUInt32BE(idx + 13);
  assert.equal(P.crc32(stamped.slice(idx, idx + 13)), stored);
  var stamped600 = Buffer.from(P.setPngDpi(png, 600));
  assert.equal(stamped600.readUInt32BE(stamped600.indexOf(Buffer.from('pHYs', 'ascii')) + 4), 23622);
  assert.throws(function () { P.setPngDpi(Buffer.from('not a png'), 300); });
});

function runCli(args, expectFail) {
  try {
    var out = cp.execFileSync(process.execPath, [path.join(__dirname, 'cli.js')].concat(args), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { status: 0, stdout: out, stderr: '' };
  } catch (e) {
    return { status: e.status, stdout: e.stdout ? e.stdout.toString() : '', stderr: e.stderr ? e.stderr.toString() : '' };
  }
}

test('CLI writes a small SVG and reports the grid as JSON', function () {
  var out = scratch('sheet.svg');
  var res = runCli([path.join(__dirname, 'samples/sample-portrait.jpg'),
    '--spec', 'schengen', '--sheet', 'a4', '--dpi', '300', '--out', out, '--json']);
  assert.equal(res.status, 0, res.stderr);
  var data = JSON.parse(res.stdout);
  assert.equal(data.perSheet, 30);
  assert.equal(data.resolutionOk, true);
  assert.deepEqual(data.headMm, { min: 32, max: 36 });
  var svg = fs.readFileSync(out, 'utf8');
  assert.ok(svg.indexOf('<svg') === 0);
  assert.ok(svg.indexOf('base64') !== -1);
  assert.ok(svg.length < 400000, 'SVG is ' + svg.length + ' bytes');
});

test('CLI matrix lists every sheet and works with --json', function () {
  var res = runCli([path.join(__dirname, 'samples/sample-portrait.jpg'), '--spec', 'us', '--matrix']);
  assert.equal(res.status, 0, res.stderr);
  assert.ok(res.stdout.indexOf('4x6 in') !== -1);
  assert.ok(res.stdout.indexOf('A4') !== -1);
  assert.ok(res.stdout.indexOf('Letter') !== -1);
  var both = runCli([path.join(__dirname, 'samples/sample-portrait.jpg'), '--spec', 'us', '--matrix', '--json']);
  assert.equal(both.status, 0, both.stderr);
  var data = JSON.parse(both.stdout); // stdout must be pure JSON when --json is set
  assert.equal(data.matrix.a4.count, 15);
  assert.equal(data.matrix['4x6'].count, 2);
});

test('CLI exits 1 when the photo is too small for the DPI', function () {
  var res = runCli([path.join(__dirname, 'samples/sample-portrait.jpg'),
    '--spec', 'canada', '--dpi', '600', '--json']);
  assert.equal(res.status, 1);
  var data = JSON.parse(res.stdout);
  assert.equal(data.resolutionOk, false);
});

test('CLI rejects unknown specs, sheets and bad numbers instead of guessing', function () {
  var photo = path.join(__dirname, 'samples/sample-portrait.jpg');
  assert.equal(runCli([photo, '--spec', 'nosuch', '--json']).status, 2);
  assert.equal(runCli([photo, '--sheet', 'nosuch', '--json']).status, 2);
  assert.equal(runCli([photo, '--dpi', 'abc', '--json']).status, 2);
  assert.equal(runCli([photo, '--dpi', '72']).status, 0); // 72 is allowed, just soft
  assert.equal(runCli([photo, '--gap', '-5', '--json']).status, 2);
  assert.equal(runCli([photo, '--margin', '99', '--json']).status, 2);
  assert.equal(runCli([photo, '--size', '35x45', '--json']).status, 2); // --size needs --spec custom
  assert.equal(runCli([photo, '--bogus', '--json']).status, 2);
  assert.equal(runCli([photo, '--spec', 'custom', '--size', '35x45', '--json']).status, 0);
});

test('CLI reads a WebP photo', function () {
  var webp = Buffer.concat([
    Buffer.from('RIFF', 'ascii'), Buffer.from([22, 0, 0, 0]), Buffer.from('WEBPVP8X', 'ascii'),
    Buffer.from([10, 0, 0, 0]),
    Buffer.from([0, 0, 0, 0, 199, 0, 0, 99, 0, 0])
  ]);
  var file = scratch('tiny.webp');
  fs.writeFileSync(file, webp);
  var res = runCli([file, '--spec', 'schengen', '--json']);
  assert.equal(res.status, 1, res.stdout + res.stderr); // 200x100 is too small, but readable
  var data = JSON.parse(res.stdout);
  assert.deepEqual(data.photo, { w: 200, h: 100 });
  assert.equal(data.resolutionOk, false);
});

var failed = 0;
tests.forEach(function (t) {
  try { t[1](); console.log('  ok  ' + t[0]); }
  catch (e) { failed++; console.log('  FAIL ' + t[0] + '\n       ' + e.message); }
});
try {
  if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
} catch (e) { /* scratch cleanup is best-effort */ }
console.log('\n' + (tests.length - failed) + '/' + tests.length + ' passed');
process.exitCode = failed ? 1 : 0;
