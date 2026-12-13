# Storybook Printer

Turns a StoryWeaver PDF into a little book printed on A4.
Each A4 sheet carries four story pages: two on the front and two on the back.
Tear it across the middle, stack the halves, and staple the left edge.

**App:** https://sreshtastories.vercel.app/
On a phone, open it in Chrome and choose **Add to Home screen** (or **Install app**). It then
works offline and appears in the Share menu, so a downloaded story can be shared straight to it.

Everything happens on the device. The PDF is never uploaded anywhere.

## How the layout works (`impose.js`)

- Each source page (StoryWeaver pages are A4 landscape) is shrunk onto half an A4 portrait
  sheet, to about 60%, leaving a white border for the printer's unprintable edge and for
  slips when the paper is fed by hand.
- **Cut and stack:** sheet *s* holds leaf *s* on its top half and leaf *sheets + s* on its
  bottom half. After tearing, the pile of top halves goes on the pile of bottom halves and
  the book is in order. Little circled numbers on the staple edge show the leaf order.
- The staple edge is the left edge of a front page, which is the right edge of its back, so
  the 12 mm margin switches sides between fronts and backs.
- Every front sheet carries `SHEET n of N - SIDE 1`, an arrow at the edge that goes into the
  printer first, and the side-2 instructions along its bottom edge, so scattered sheets can be
  put back without the app. A half that holds no part of the book says "Spare half".
- StoryWeaver's credits page and back-cover blurb are recognised by their text and left
  out by default (`isCreditPage`). Tap a page in the app to put it back in.

## Printer setup (HP Smart Tank 589)

The printer has no automatic duplex. The second pass is always done the same way:

1. Pictures facing up, sort the sheets with sheet 1 on top.
2. Turn the pile over sideways, like a book page (printed side down).
3. Put it back in with the arrow edge first.

How the printer then feeds and prints is recorded in a *profile*:

| field | meaning |
|---|---|
| `backsReversed` | the backs file goes out last sheet first (the tray feeds from the other end of the pile) |
| `backsUpsideDown` | the backs are drawn rotated 180 degrees |
| `backFace` | `down` (normal) or `up`, if the printer prints on the face-down side |

The app's **printer test** (2 sheets) works these out and stores them on that device.
To make them the default on every phone, copy the answers into `config.js` (`BAKED_PROFILE`,
with `tested: true`) and bump `VERSION` in `sw.js`. The test screen shows a short setup code:
`R`/`N` = reversed or not, `U`/`S` = upside down or straight, `D`/`F` = back face down or up.

Current state: **not yet tested on the real printer** (`config.js` holds the defaults).

## Hosting

Vercel project `sreshtastories` (static, no build step), connected to this repo: every push
to `main` deploys. `.vercelignore` keeps tests and scripts off the site. It moved here from
GitHub Pages on 2026-12-13, after Google Safe Browsing wrongly flagged `rahulnani08.github.io`
as phishing.

## Developing

```
npm install
npm test                                        # layout tests (node --test)
node scripts/make-book.mjs story.pdf out        # build the print files from the command line
python scripts/preview.py out                   # render them to PNG strips for checking
```

`vendor/` holds pdf-lib and pdf.js (legacy build), copied from `node_modules` so the app
works offline. After changing any app file, bump `VERSION` in `sw.js` so installed copies update.
