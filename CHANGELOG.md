# Changelog

## 2.0.0 — 28 November 2026

A correctness release. The Japan preset changed size, the CLI now rejects
bad input instead of guessing, and the SVG format changed, so this is a
major version.

### Fixed — wrong numbers

- **Japan visa is 45 x 45 mm, not 35 x 45.** The old preset was the
  Japanese *passport* size. A Schengen-sized photo is rejected for a
  Japan visa. Head 32–36 mm.
- **The UK is no longer lumped in with Schengen.** Same 35 x 45 frame,
  different head: the UK wants 29–34 mm, Schengen 32–36 mm. The UK is
  now its own preset.
- **Egypt's "head 75–80%" was invented.** Egypt publishes no head-size
  rule, so the preset no longer claims one and the head guides switch
  off for it, with an explanation instead of a made-up band.
- **The US head is 25–35 mm** (1–1⅜ in), not a vague "50–69%".
- **The head guides were wrong for every spec.** One fixed ellipse
  (58% of the photo height) cannot represent Schengen's 71–80% or the
  US's 49–69%. Guides are now drawn from each spec's own published
  head rule: crown band, chin line, eye line.

### Fixed — wrong output

- **Turned layouts printed sideways faces.** When the layout turned a
  photo 90° to fit more on the sheet (e.g. Egypt on 4x6), the photo
  was drawn upright inside a landscape cell — the head was cropped
  and the cut-out piece was sideways. The photo is now drawn turned
  inside each cell, in the preview, the PNG and the SVG, so the cut-out
  piece is upright after you turn it.
- **SVG export with the sample photo was broken.** It embedded the
  literal text `samples/sample-portrait.jpg` as the image reference
  instead of the photo. The browser now converts the photo to a data
  URI first, and refuses to ship an empty sheet when it cannot.
- **The PNG carried no DPI.** A print shop reading it had to guess.
  PNG exports now carry the DPI in a `pHYs` chunk (300 or 600 as
  chosen), verified with a valid CRC.
- **The CLI could not read WebP** (exit 2) even though the page
  accepts it. The CLI now reads JPEG, PNG, WebP, GIF and BMP, and
  honours JPEG EXIF orientation instead of reporting the stored
  dimensions. The browser no longer double-rotates EXIF photos either.

### Fixed — silent guessing

- Unknown `--spec` / `--sheet`, a non-numeric `--dpi`, a negative
  `--gap`, `--size` without `--spec custom` and unknown flags used to
  be silently accepted (or silently reinterpreted). They are now usage
  errors (exit 2) with a message saying what is wrong.
- `--matrix --json` used to print human-readable lines *before* the
  JSON, so the output was not JSON at all. The matrix is now part of
  the JSON object when `--json` is set.
- The Print button appended a new `<style>` to the page on every
  click. It now reuses one.

### Added

- Five new presets, each checked against its authority: **UK**,
  **New Zealand** (35 x 45, head 29–34 mm), **Türkiye** (50 x 60),
  **Brazil** (50 x 70, under-5s), **UAE / Dubai visa** (43 x 55,
  with an honest note that it is the typing-centre convention, not a
  published figure). New **10x15 cm** paper size and a custom paper
  size in the page (the CLI already had it).
- Per-spec notes in the page: the head rule, the one thing people get
  wrong about that document, and the authority that publishes the rule.
- SVG sheets embed the photo **once** and reuse it with `<use>`: a
  30-photo A4 sheet is about 270 KB instead of 3.9 MB. `--inline-images`
  restores the old one-copy-per-cell form for very old SVG software.
- `--no-rotate` flag for sheets that must not turn the photo.
- Zoom +/- buttons, custom paper size fields, and a print checklist
  in the page (print at 100%, measure one photo with a ruler).
- `package.json` (`npm test`), and `P.headGuide`, `P.cellImagePlacement`,
  `P.imageSize`, `P.setPngDpi` in the library.

### Changed

- Tests grew from 15 to 30 and no longer depend on the system `/tmp`,
  which is a small shared tmpfs on some machines and made the CLI test
  fail for lack of space. They use a scratch directory inside the repo
  and clean it up.
- `computeLayout` now throws on a non-positive photo or paper size
  instead of returning an empty grid.

## 1.0.0 — 28 November 2026

Initial release: offline page plus SVG CLI, 9 country presets, 5 paper
sizes, crop marks, resolution check, 15 tests.
