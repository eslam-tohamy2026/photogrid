# photogrid

**Print-ready photo sheets, measured in millimetres.**

[![photogrid](docs/screenshot.png)](https://eslam-tohamy2026.github.io/photogrid/)

- **Live demo:** https://eslam-tohamy2026.github.io/photogrid/ (add `#demo` to load the sample portrait)
- **Offline by design:** one HTML page, no network calls (`connect-src 'none'`), no fonts, no analytics, no dependencies, no account. The photo never leaves your computer.
- **Also a CLI:** zero-dependency Node, writes an SVG sheet at exact physical size.

Visa photos, passport photos, ID photos: the hard part is never the photo, it is the sheet. The head has to sit in the right band, the photo has to be exactly 35 x 45 mm, the print shop needs 300 DPI, and you want ten copies on one A4 instead of one copy and a pair of scissors.

photogrid lays it out to the millimetre, tells you whether your photo has enough pixels, and exports a print-ready sheet.

![Thirty Schengen photos on one A4 sheet, with crop marks](docs/sheet-schengen-a4.png)

*Thirty 35 x 45 mm Schengen photos on one A4 sheet, with crop marks. The sample portrait is an illustration, not a real photo.*

## What it does

- **Real specs:** 13 country presets plus custom size — US, Schengen, UK, Egypt, Canada, China, India, Japan, Australia, New Zealand, Türkiye, Brazil, UAE. Each one carries the head-size rule its authority actually publishes (see the table below), not a guess.
- **Real paper:** 4x6 in, 10x15 cm, 5x7 in, A4, A5, Letter, or a custom sheet.
- **Exact DPI:** 300 or 600. The PNG carries its DPI in the file (a `pHYs` chunk), so a print shop reads it at the intended physical size instead of guessing 96 DPI, and the printed page matches the PNG.
- **Crop with your eyes:** drag to move, zoom up to 260%, rotate 90°, with head guides drawn from the chosen spec's own head rule — the crown must fall between the two dashed lines, the chin on the solid line.
- **Turned layouts that actually work:** when turning the photo 90° fits more on the sheet, the photo is drawn turned inside each cell, so the cut-out piece is upright after you turn it. The preview says so plainly ("turned 90° — cut out, then turn upright").
- **Print-shop ready:** crop marks, optional cut lines, and an SVG export that keeps millimetres and embeds the photo once (a 30-photo sheet is about 270 KB, not 4 MB).
- **Resolution check:** "needs 413 x 531 px at 300 DPI, your photo is 900 x 1200" — before you waste a print.
- **Phone photos:** JPEG EXIF orientation is honoured in the browser and in the CLI, so a sideways phone photo comes out upright everywhere.

## The specs

Checked against each issuing authority's own published rules on 28 November 2026. Rules change — the authority that issues the document makes the final call, so check its page before you submit.

| Preset | Photo | Head, chin to crown | Source |
| --- | --- | --- | --- |
| US passport | 2 x 2 in (50.8 x 50.8 mm) | 25–35 mm (1–1⅜ in) | US Dept. of State |
| Schengen visa | 35 x 45 mm | 32–36 mm (70–80%) | ICAO Doc 9303; German missions |
| UK passport | 35 x 45 mm | 29–34 mm | GOV.UK / HM Passport Office |
| Egypt passport | 40 x 60 mm (4 x 6 cm) | *no rule published* | PENA / MFA Egypt |
| Canada passport | 50 x 70 mm | 31–36 mm | IRCC / Canada.ca |
| China visa | 33 x 48 mm | 28–33 mm; crown 3–5 mm from the top, chin ≥ 7 mm from the bottom | MFA China / CVASC |
| India visa / OCI | 51 x 51 mm (2 x 2 in) | 25–35 mm | Bureau of Immigration, India |
| Japan visa | 45 x 45 mm (square) | 32–36 mm | MOFA Japan |
| Australia passport | 35 x 45 mm | 32–36 mm | Australian Passport Office |
| New Zealand passport | 35 x 45 mm | 29–34 mm (about 60–70%) | NZ Dept. of Internal Affairs |
| Türkiye passport | 50 x 60 mm | 32–36 mm | NVİ, Türkiye Ministry of Interior |
| Brazil passport (under 5) | 50 x 70 mm | 49–56 mm (70–80%) | Polícia Federal, Brazil |
| UAE / Dubai visa | 43 x 55 mm | 38.5–44 mm (70–80%) | ICP (UAE), working convention |

Things worth knowing before you print:

- **UK ≠ Schengen.** Same 35 x 45 frame, different head: the UK wants 29–34 mm, Schengen 32–36 mm. A head at 30 mm passes in London and fails in Berlin.
- **Japan visa is square.** 45 x 45 mm. The 35 x 45 rectangle is the Japanese *passport* size; a Schengen photo is rejected for a Japan visa. (Applications made in mainland China use 35 x 45 instead.)
- **Egypt publishes no head-size rule.** The guides switch off for Egypt and the app says so, instead of inventing a band. Egypt wants 3 photos in Egypt and 4 from missions abroad — and the embassy in Washington asks for 2 x 2 in instead.
- **India visa ≠ India passport.** The visa/OCI photo is the square 51 x 51 mm; the Passport Seva digital upload is 35 x 45 mm. Pick the document, not the country.
- **Türkiye: do not trim.** The 50 x 60 print is scanned; a print trimmed to 35 x 45 is refused.
- **Brazil: only children under 5 hand in a print.** In Brazil adults are photographed at the Polícia Federal appointment; a print you bring is not used.
- **UAE: 43 x 55 is the working size, not a published one.** Typing centres and photo tools cut to it, but ICP's own published spec gives a 35–40 mm width — confirm with your portal.
- **Australia: the print matters as much as the size.** Dye-sublimation on glossy paper of 200 gsm or more, not an inkjet print.

## How to print it right

1. Print at **100% / Actual size** — never "Fit to page" or "Shrink to fit". Those options rescale the sheet and your 35 mm photo stops being 35 mm.
2. After printing, **measure one photo with a ruler**. It must be exactly the size the app shows (e.g. 35 x 45 mm). If it is not, the printer scaled the page: check step 1.
3. If your printer cannot print to the edge of the paper, raise the **margin** — the crop marks need room. 4 mm is usually enough; borderless photo paper avoids the problem entirely.
4. **300 DPI** is what print shops expect. Use 600 DPI only if the shop asks for it; it quadruples the PNG's pixel count without changing the physical size.
5. Cut on the crop marks, not on the photo edge — the marks sit 1 mm outside each photo.

![Egyptian passport photos turned 90 degrees on a 4x6 sheet](docs/screenshot-egypt-4x6.png)

*Egypt 40 x 60 mm on a 4x6 in sheet: four photos, turned 90° to fit. Cut them out, turn each one upright.*

## The CLI

```bash
node cli.js photo.jpg --spec schengen --sheet a4 --out sheet.svg
node cli.js photo.jpg --spec us --sheet 4x6 --dpi 600 --zoom 1.2 --out sheet.svg
node cli.js photo.jpg --spec egypt --matrix          # how many fit on each paper
node cli.js photo.jpg --spec schengen --json         # machine readable summary
node cli.js photo.jpg --spec japan --sheet a4 --json # 45x45 mm, head 32-36 mm
```

| Flag | Meaning |
| --- | --- |
| `--spec <id>` | `us`, `schengen`, `uk`, `egypt`, `canada`, `china`, `india`, `japan`, `australia`, `newzealand`, `turkey`, `brazil`, `uae`, `custom` |
| `--size <w>x<h>` | custom photo size in mm (with `--spec custom` only) |
| `--sheet <id>` | `4x6`, `10x15`, `5x7`, `a4`, `a5`, `letter`, `custom` |
| `--sheet-size <w>x<h>` | custom paper in mm (with `--sheet custom` only) |
| `--dpi <n>` | whole number, 72–1200 (default 300) |
| `--gap`, `--margin` | spacing in mm, 0–50 |
| `--zoom`, `--ox`, `--oy` | crop inside the frame (zoom 0.5–5, pan −1 to 1) |
| `--no-marks`, `--cut` | crop marks off, cut lines on |
| `--no-rotate` | never turn the photo 90° to fit more on a sheet |
| `--inline-images` | embed the photo once per cell in the SVG (larger file; default embeds it once and reuses it) |
| `--out <file.svg>` | write the sheet |
| `--matrix` | counts for every paper size |
| `--json` | summary as JSON (includes the matrix when `--matrix` is set, and the head rule as `headMm`) |

Exit code `1` means the photo does not have enough pixels for the chosen DPI — the sheet is still written, with a warning on stderr. Exit code `2` is a usage error: an unknown spec or sheet, a bad number, `--size` without `--spec custom`. That makes it usable as a check in a script. Reads JPEG, PNG, WebP, GIF and BMP; JPEG EXIF orientation is honoured.

## Use it as a library

```js
const P = require('./app.js');
const layout = P.computeLayout({ spec: 'schengen', sheet: 'a4', gap: 2, margin: 4 });
layout.count;                    // 30
P.pixelsNeeded(35, 45, 300);     // { w: 413, h: 531 }
P.headGuide(P.SPECS.schengen);   // { chinY: 40.5, topMinY: 4.5, topMaxY: 8.5, eyeY: 22.8, ... }
P.imageSize(buffer);             // { w: 900, h: 1200, format: 'jpeg', orientation: 1 }
P.setPngDpi(pngBytes, 300);      // Uint8Array with a pHYs chunk stamped in
P.sheetSVG({ layout, imageDataUri, srcW: 900, srcH: 1200 });
```

## Tests

```bash
npm test        # or: node test.js
```

30 tests: mm/px conversion, grid maths for every paper, cells inside the paper, rotation on and off, cover-crop and pan maths, per-cell placement in turned layouts, head guides, image-size reading for JPEG/PNG/WebP/GIF/BMP, EXIF orientation, PNG DPI stamping with a valid CRC, SVG structure and the one-embed reuse, and the CLI end to end — including the too-small exit code, the usage-error exit code, and `--matrix --json` producing pure JSON.

## How it compares

Most passport-photo tools online are upload services: you send your photo to their server, they detect the face, remove the background, and charge for the download — often after showing you a free preview with a watermark. photogrid is the opposite trade:

| | photogrid | Typical upload makers |
| --- | --- | --- |
| Photo leaves your computer | Never — everything runs in the page or on your command line | Uploaded to their server |
| Price / account / watermark | Free, no account, no watermark | Often paywalled or watermarked past the preview |
| Photo sizes | 13 presets, each with its authority's head rule, plus custom | Usually the same few sizes, head rules vary in accuracy |
| Output | PNG with DPI metadata, SVG at exact millimetres, direct printing | Usually a single JPEG, sometimes at the wrong DPI |
| Face detection | None — you frame the head against the guides | Automatic, when it works |
| Background removal / retouching | None, deliberately — most authorities refuse edited photos | Often offered, even where the rules forbid it |

What photogrid will not do for you: detect a face, measure your head automatically, whiten a background, or retouch anything. The guides show where the head belongs; measuring your crop against them is your job, and the government office is the judge. That is a deliberate limit — several authorities (the US, Germany, Australia) refuse photos that have been digitally altered, so a tool that edits the face would do more harm than good.

## Limits, said plainly

- It does not detect faces. The head guides are guides; the government office is the judge. If a spec says "head 32-36 mm", measure your crop against the guide.
- It does not retouch, whiten backgrounds, or remove shadows. It crops and lays out.
- Prints depend on your printer's actual margins. Crop marks and a 4 mm margin are usually enough; if your printer cannot print to the edge, raise the margin.
- When the page is opened straight from disk (`file://`), the sample photo previews fine but its exports need an uploaded photo file instead — browsers taint the canvas for disk-loaded images. Open the hosted page, or upload the photo, and everything exports.
- The SVG reuses one embedded photo with `<use>`; very old SVG software that does not understand `<use>` can use `--inline-images` in the CLI for the one-copy-per-cell form.
- Specs were checked on 28 November 2026. Rules change; the numbers in the table are a starting point, not a promise.

## License

MIT. See [CHANGELOG.md](CHANGELOG.md) for what changed in each version.
