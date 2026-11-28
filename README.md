# photogrid

**Print-ready photo sheets, measured in millimetres.**

[![photogrid](docs/screenshot.png)](https://eslam-tohamy2026.github.io/photogrid/)

- **Live demo:** https://eslam-tohamy2026.github.io/photogrid/ (add `#demo` to load a sample portrait)
- **Offline by design:** one HTML page, no network calls (`connect-src 'none'`), no fonts, no analytics, no dependencies
- **Also a CLI:** zero-dependency Node, writes an SVG sheet at exact physical size

Visa photos, passport photos, ID photos: the hard part is never the photo, it is the sheet. The head has to sit in the right band, the photo has to be exactly 35 x 45 mm, the print shop needs 300 DPI, and you want ten copies on one A4 instead of one copy and a pair of scissors.

photogrid lays it out to the millimetre, tells you whether your photo has enough pixels, and exports a print-ready sheet.

## What it does

- **Real specs:** US passport (2x2 in), Schengen / UK (35x45), Egypt visa / ID (40x60), Canada (50x70), China (33x48), India (51x51), Japan (35x45), Australia (35x45), or any custom size in mm.
- **Real paper:** 4x6 in, 5x7 in, A4, A5, Letter, or a custom sheet.
- **Exact DPI:** 300 or 600. The PNG and the printed page are the same physical size.
- **Crop with your eyes:** drag to move, zoom up to 260%, rotate 90°, with head and eye-line guides drawn on the first frame.
- **Print-shop ready:** crop marks, optional cut lines, and an SVG export that keeps millimetres and embeds the photo.
- **Resolution check:** "needs 413 x 531 px at 300 DPI, your photo is 900 x 1200" - before you waste a print.

## The CLI

```bash
node cli.js photo.jpg --spec schengen --sheet a4 --out sheet.svg
node cli.js photo.jpg --spec us --sheet 4x6 --dpi 600 --zoom 1.2 --out sheet.svg
node cli.js photo.jpg --spec egypt --matrix          # how many fit on each paper
node cli.js photo.jpg --spec schengen --json         # machine readable summary
```

| Flag | Meaning |
| --- | --- |
| `--spec <id>` | `us`, `schengen`, `egypt`, `canada`, `china`, `india`, `japan`, `australia`, `custom` |
| `--size <w>x<h>` | custom photo size in mm |
| `--sheet <id>` | `4x6`, `5x7`, `a4`, `a5`, `letter` |
| `--sheet-size <w>x<h>` | custom paper in mm |
| `--dpi <n>` | 300 (default) or 600 |
| `--gap`, `--margin` | spacing in mm |
| `--zoom`, `--ox`, `--oy` | crop inside the frame |
| `--no-marks`, `--cut` | crop marks off, cut lines on |
| `--out <file.svg>` | write the sheet |
| `--matrix` | counts for every paper size |
| `--json` | summary as JSON |

Exit code `1` means the photo does not have enough pixels for the chosen DPI. That makes it usable as a check in a script.

## Use it as a library

```js
const P = require('./app.js');
const layout = P.computeLayout({ spec: 'schengen', sheet: 'a4', gap: 2, margin: 4 });
layout.count;                    // 30
P.pixelsNeeded(35, 45, 300);     // { w: 413, h: 531 }
P.sheetSVG({ layout, imageDataUri, srcW: 900, srcH: 1200 });
```

## Tests

```bash
node test.js
```

15 tests: mm/px conversion, grid maths for every paper, cells inside the paper, rotation, cover-crop and pan maths, crop marks, SVG structure and cell counts, and the CLI end to end including the too-small exit code.

## Limits, said plainly

- It does not detect faces. The head guides are guides; the government office is the judge. If a spec says "head 32-36 mm", measure your crop against the guide.
- It does not retouch, whiten backgrounds, or remove shadows. It crops and lays out.
- Prints depend on your printer's actual margins. Crop marks and a 4 mm margin are usually enough; if your printer cannot print to the edge, raise the margin.
- EXIF rotation is applied by the browser, not by the CLI, so a phone photo may need `--zoom`/`--ox` tweaking in the CLI path.

## License

MIT.
