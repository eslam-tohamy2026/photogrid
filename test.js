'use strict';
var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var cp = require('child_process');
var P = require('./app.js');

var tests = [];
function test(name, fn) { tests.push([name, fn]); }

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

test('SVG sheet has the right physical size and one cell per photo', function () {
  var l = P.computeLayout({ spec: 'schengen', sheet: 'a4', gap: 2, margin: 4 });
  var svg = P.sheetSVG({ layout: l, imageDataUri: 'data:image/jpeg;base64,AAAA', srcW: 900, srcH: 1200 });
  assert.ok(svg.indexOf('width="210mm"') !== -1);
  assert.ok(svg.indexOf('height="297mm"') !== -1);
  var clips = svg.match(/<clipPath/g) || [];
  var images = svg.match(/<image/g) || [];
  assert.equal(clips.length, 30);
  assert.equal(images.length, 30);
});

test('SVG can drop the crop marks', function () {
  var l = P.computeLayout({ spec: 'us', sheet: '4x6' });
  var withMarks = P.sheetSVG({ layout: l, imageDataUri: 'data:image/jpeg;base64,AAAA', srcW: 900, srcH: 1200 });
  var without = P.sheetSVG({ layout: l, imageDataUri: 'data:image/jpeg;base64,AAAA', srcW: 900, srcH: 1200, marks: false });
  assert.ok((withMarks.match(/<line/g) || []).length > 0);
  assert.equal((without.match(/<line/g) || []).length, 0);
});

test('CLI writes an SVG and reports the grid as JSON', function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photogrid-'));
  var out = path.join(dir, 'sheet.svg');
  var res = cp.execFileSync(process.execPath, [path.join(__dirname, 'cli.js'), path.join(__dirname, 'samples/sample-portrait.jpg'),
    '--spec', 'schengen', '--sheet', 'a4', '--dpi', '300', '--out', out, '--json'], { encoding: 'utf8' });
  var data = JSON.parse(res);
  assert.equal(data.perSheet, 30);
  assert.equal(data.resolutionOk, true);
  var svg = fs.readFileSync(out, 'utf8');
  assert.ok(svg.indexOf('<svg') === 0);
  assert.ok(svg.indexOf('base64') !== -1);
});

test('CLI matrix lists every sheet', function () {
  var out = cp.execFileSync(process.execPath, [path.join(__dirname, 'cli.js'), path.join(__dirname, 'samples/sample-portrait.jpg'), '--spec', 'us', '--matrix'], { encoding: 'utf8' });
  assert.ok(out.indexOf('4x6 in') !== -1);
  assert.ok(out.indexOf('A4') !== -1);
  assert.ok(out.indexOf('Letter') !== -1);
});

test('CLI exits 1 when the photo is too small for the DPI', function () {
  var status = 0;
  try {
    cp.execFileSync(process.execPath, [path.join(__dirname, 'cli.js'), path.join(__dirname, 'samples/sample-portrait.jpg'),
      '--spec', 'canada', '--dpi', '600', '--json'], { stdio: 'pipe' });
  } catch (e) { status = e.status; }
  assert.equal(status, 1);
});

var failed = 0;
tests.forEach(function (t) {
  try { t[1](); console.log('  ok  ' + t[0]); }
  catch (e) { failed++; console.log('  FAIL ' + t[0] + '\n       ' + e.message); }
});
console.log('\n' + (tests.length - failed) + '/' + tests.length + ' passed');
process.exitCode = failed ? 1 : 0;
