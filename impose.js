// Page layout for a cut-and-stack storybook.
//
// One A4 portrait sheet is torn across the middle into two A5 landscape leaves.
// Each leaf carries one story page on its front and the next one on its back.
// Sheet s holds leaf s on its top half and leaf (sheets + s) on its bottom half,
// so after tearing, the pile of top halves laid on the pile of bottom halves is
// already in reading order. The staple edge is the left edge of each front page,
// which is the right edge of its back, so the wide margin swaps sides.
//
// Nothing here touches the DOM: the browser app and the node tests share it.
// Pass in the pdf-lib module (the browser and node load it from different paths).

export const MM = 72 / 25.4;
export const A4 = { w: 595.28, h: 841.89 };
export const HALF = A4.h / 2;
export const GUTTER = 12 * MM; // staple edge
export const OUTER = 5 * MM;
export const STRIP = 11 * MM; // top/bottom band of each half: labels and printer slack

// How this printer turns paper on the second pass. Learned once from the test sheets.
//   backsReversed:   the backs file must go out last sheet first
//   backsUpsideDown: the backs must be drawn rotated 180 degrees
//   backFace:        which way the printed fronts face when they go back in
export const DEFAULT_PROFILE = Object.freeze({
  backsReversed: false,
  backsUpsideDown: false,
  backFace: 'down',
});

const CREDIT_PATTERNS = [
  /made possible by Pratham Books/i,
  /StoryWeaver platform/i,
  /Pratham Books goes digital/i,
  /This is a Level \d book/i,
  /Creative Commons licen[cs]es? can be downloaded/i,
];

// StoryWeaver ends every book with a credits/licence page and a back-cover blurb.
export function isCreditPage(text) {
  return CREDIT_PATTERNS.some((re) => re.test(text || ''));
}

// Which story page goes where. Page indices are into the selected pages (0-based);
// `page: null` means that side of the leaf stays blank.
export function planBook(pageCount) {
  if (!Number.isInteger(pageCount) || pageCount < 1) throw new Error('No pages selected');
  const leaves = Math.ceil(pageCount / 2);
  const sheets = Math.ceil(leaves / 2);
  const slot = (leaf, side) => {
    const p = leaf * 2 + (side === 'back' ? 1 : 0);
    return { leaf: leaf < leaves ? leaf : null, page: leaf < leaves && p < pageCount ? p : null };
  };
  const plan = [];
  for (let s = 0; s < sheets; s++) {
    const top = s;
    const bottom = sheets + s;
    plan.push({
      sheet: s + 1,
      front: { top: slot(top, 'front'), bottom: slot(bottom, 'front') },
      back: { top: slot(top, 'back'), bottom: slot(bottom, 'back') },
    });
  }
  return { leaves, sheets, plan };
}

// The box a story page may fill, in A4 points, before centring.
export function cellBox(half, side) {
  const y0 = half === 'top' ? HALF : 0;
  const left = side === 'front' ? GUTTER : OUTER;
  return { x: left, y: y0 + STRIP, w: A4.w - GUTTER - OUTER, h: HALF - 2 * STRIP };
}

export function fitInto(box, pw, ph) {
  const scale = Math.min(box.w / pw, box.h / ph);
  const w = pw * scale;
  const h = ph * scale;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h, scale };
}

// Up arrow, tip at (x, y). Drawn as a path: the standard fonts have no arrow glyph.
function drawUpArrow(page, PDFLib, x, y, size, color) {
  const s = size / 12;
  page.drawSvgPath('M 0 0 L 6 7 L 3.5 7 L 3.5 12 L -3.5 12 L -3.5 7 L -6 7 Z', {
    x,
    y,
    scale: s,
    color,
  });
}

async function fonts(doc, PDFLib) {
  return {
    regular: await doc.embedFont(PDFLib.StandardFonts.Helvetica),
    bold: await doc.embedFont(PDFLib.StandardFonts.HelveticaBold),
  };
}

function drawRight(page, text, x, y, size, font, color) {
  page.drawText(text, { x: x - font.widthOfTextAtSize(text, size), y, size, font, color });
}

function drawCentred(page, text, cx, y, size, font, color) {
  page.drawText(text, { x: cx - font.widthOfTextAtSize(text, size) / 2, y, size, font, color });
}

// The three checks for loading the pile for side 2. They describe how the pile must
// look in the printer, never a sequence of moves, which proved easy to misread.
export function side2Checks(profile) {
  return [
    profile.backFace === 'up' ? 'Pictures UP (do not flip)' : 'Pictures DOWN (blank side up)',
    'Arrow end goes in first',
    'SHEET 1 on top',
  ];
}

function drawLeafNumber(page, PDFLib, f, leaf, half, side) {
  if (leaf == null) return;
  const grey = PDFLib.rgb(0.55, 0.55, 0.55);
  const y0 = half === 'top' ? HALF : 0;
  const cx = side === 'front' ? GUTTER / 2 + 1 : A4.w - GUTTER / 2 - 1;
  const cy = y0 + HALF / 2;
  page.drawCircle({ x: cx, y: cy, size: 7, borderColor: grey, borderWidth: 0.6 });
  drawCentred(page, String(leaf + 1), cx, cy - 2.8, 8, f.bold, grey);
}

function drawTearLine(page, PDFLib, f) {
  const grey = PDFLib.rgb(0.6, 0.6, 0.6);
  page.drawLine({
    start: { x: 0, y: HALF },
    end: { x: A4.w, y: HALF },
    thickness: 0.5,
    color: grey,
    dashArray: [4, 3],
  });
  const label = 'fold and tear here';
  const w = f.regular.widthOfTextAtSize(label, 6);
  page.drawRectangle({ x: A4.w / 2 - w / 2 - 4, y: HALF - 4, width: w + 8, height: 8, color: PDFLib.rgb(1, 1, 1) });
  drawCentred(page, label, A4.w / 2, HALF - 2, 6, f.regular, grey);
}

function drawFrontStrips(page, PDFLib, f, { sheetNo, sheets, profile }) {
  const ink = PDFLib.rgb(0.1, 0.1, 0.1);
  const topY = A4.h - 8 * MM; // baseline, well inside the printable area
  drawUpArrow(page, PDFLib, OUTER + 8, A4.h - 4.2 * MM, 16, ink);
  page.drawText('THIS END GOES IN FIRST', { x: OUTER + 20, y: topY, size: 11, font: f.bold, color: ink });
  drawRight(page, `SHEET ${sheetNo} of ${sheets}`, A4.w - OUTER, topY, 14, f.bold, ink);

  // Bottom line: "SIDE 2:  (1) ...  (2) ...  (3) ..." with numbers in filled circles.
  const checks = side2Checks(profile);
  const lead = 'SIDE 2:';
  const gap = 14;
  const badge = (size) => size * 1.25; // circle diameter
  const widthAt = (size) =>
    f.bold.widthOfTextAtSize(lead, size) +
    checks.reduce((w, c) => w + gap + badge(size) + 4 + f.bold.widthOfTextAtSize(c, size), 0);
  let size = 10;
  while (widthAt(size) > A4.w - 2 * OUTER && size > 6) size -= 0.25;
  const y = 5.5 * MM;
  let x = (A4.w - widthAt(size)) / 2;
  page.drawText(lead, { x, y, size, font: f.bold, color: ink });
  x += f.bold.widthOfTextAtSize(lead, size);
  checks.forEach((c, i) => {
    x += gap;
    const r = badge(size) / 2;
    page.drawCircle({ x: x + r, y: y + size * 0.35, size: r, color: ink });
    drawCentred(page, String(i + 1), x + r, y + size * 0.35 - size * 0.33, size * 0.9, f.bold, PDFLib.rgb(1, 1, 1));
    x += badge(size) + 4;
    page.drawText(c, { x, y, size, font: f.bold, color: ink });
    x += f.bold.widthOfTextAtSize(c, size);
  });
}

function drawBackStrip(page, PDFLib, f, { sheetNo, sheets }) {
  const grey = PDFLib.rgb(0.45, 0.45, 0.45);
  drawRight(page, `SHEET ${sheetNo} of ${sheets}  -  SIDE 2 (back)`, A4.w - OUTER, A4.h - 7.5 * MM, 8, f.bold, grey);
}

// Rotate everything drawn on `page` by 180 degrees about its centre.
function beginUpsideDown(page, PDFLib) {
  page.pushOperators(PDFLib.pushGraphicsState(), PDFLib.concatTransformationMatrix(-1, 0, 0, -1, A4.w, A4.h));
}
function endUpsideDown(page, PDFLib) {
  page.pushOperators(PDFLib.popGraphicsState());
}

/**
 * Make the two print files for a book.
 * @param PDFLib     the pdf-lib module
 * @param srcBytes   the story PDF (Uint8Array / ArrayBuffer)
 * @param selected   source page indices (0-based) in reading order
 * @param profile    printer profile (see DEFAULT_PROFILE)
 * @param opts       { title, onlySheet } onlySheet: 1-based sheet to reprint alone
 * @returns { fronts, backs, sheets, leaves, plan }  fronts/backs are Uint8Array
 */
export async function buildBook(PDFLib, srcBytes, selected, profile = DEFAULT_PROFILE, opts = {}) {
  const { leaves, sheets, plan } = planBook(selected.length);
  const src = await PDFLib.PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const fronts = await PDFLib.PDFDocument.create();
  const backs = await PDFLib.PDFDocument.create();
  const title = opts.title || src.getTitle() || '';
  for (const d of [fronts, backs]) {
    d.setTitle(title ? `${title} - storybook` : 'Storybook');
    d.setCreator('Storybook Printer');
  }
  const ff = await fonts(fronts, PDFLib);
  const fb = await fonts(backs, PDFLib);
  const embF = await fronts.embedPdf(src, selected);
  const embB = await backs.embedPdf(src, selected);

  const wanted = opts.onlySheet ? plan.filter((p) => p.sheet === opts.onlySheet) : plan;
  if (!wanted.length) throw new Error(`There is no sheet ${opts.onlySheet}`);

  const place = (page, emb, slot, half, side, f) => {
    if (slot.leaf == null && side === 'front') {
      // Nothing of the book lands on this half: say so, so nobody staples it in.
      const cy = (half === 'top' ? HALF : 0) + HALF / 2;
      const grey = PDFLib.rgb(0.6, 0.6, 0.6);
      drawCentred(page, 'Spare half - not part of the book', A4.w / 2, cy + 4, 14, f.bold, grey);
      drawCentred(page, 'Tear it off and use it for drawing.', A4.w / 2, cy - 14, 11, f.regular, grey);
    }
    if (slot.page != null) {
      const e = emb[slot.page];
      const r = fitInto(cellBox(half, side), e.width, e.height);
      page.drawPage(e, { x: r.x, y: r.y, width: r.w, height: r.h });
    }
    drawLeafNumber(page, PDFLib, f, slot.leaf, half, side);
  };

  for (const p of wanted) {
    const page = fronts.addPage([A4.w, A4.h]);
    place(page, embF, p.front.top, 'top', 'front', ff);
    place(page, embF, p.front.bottom, 'bottom', 'front', ff);
    drawTearLine(page, PDFLib, ff);
    drawFrontStrips(page, PDFLib, ff, { sheetNo: p.sheet, sheets, profile });
  }

  const backOrder = profile.backsReversed ? [...wanted].reverse() : wanted;
  for (const p of backOrder) {
    const page = backs.addPage([A4.w, A4.h]);
    if (profile.backsUpsideDown) beginUpsideDown(page, PDFLib);
    place(page, embB, p.back.top, 'top', 'back', fb);
    place(page, embB, p.back.bottom, 'bottom', 'back', fb);
    drawBackStrip(page, PDFLib, fb, { sheetNo: p.sheet, sheets });
    if (profile.backsUpsideDown) endUpsideDown(page, PDFLib);
  }

  return { fronts: await fronts.save(), backs: await backs.save(), sheets, leaves, plan };
}

/**
 * Two test sheets that show how the printer turns paper on the second pass.
 * Backs are never corrected, so the answers describe the printer itself. Only the
 * face-up/face-down wording follows what an earlier test found.
 */
export async function buildTestSheets(PDFLib, backFace = 'down') {
  const profile = { ...DEFAULT_PROFILE, backFace };
  const fronts = await PDFLib.PDFDocument.create();
  const backs = await PDFLib.PDFDocument.create();
  const ff = await fonts(fronts, PDFLib);
  const fb = await fonts(backs, PDFLib);
  const ink = PDFLib.rgb(0.1, 0.1, 0.1);
  const blue = PDFLib.rgb(0.1, 0.35, 0.8);
  const orange = PDFLib.rgb(0.85, 0.4, 0.05);
  const sheets = 2;
  for (let n = 1; n <= sheets; n++) {
    const page = fronts.addPage([A4.w, A4.h]);
    drawFrontStrips(page, PDFLib, ff, { sheetNo: n, sheets, profile });
    drawUpArrow(page, PDFLib, A4.w / 2, A4.h - 20 * MM, 120, blue);
    drawCentred(page, 'TEST SHEET', A4.w / 2, A4.h - 75 * MM, 28, ff.bold, ink);
    drawCentred(page, String(n), A4.w / 2, HALF + 40, 120, ff.bold, blue);
    drawCentred(page, 'FRONT', A4.w / 2, HALF + 12, 22, ff.bold, ink);
    drawCentred(page, 'The blue arrow points at the edge that went into the printer first.', A4.w / 2, HALF - 50, 12, ff.regular, ink);
    drawCentred(page, 'Leave this sheet as it is. The app will tell you what to do next.', A4.w / 2, HALF - 68, 12, ff.regular, ink);
    drawTearLine(page, PDFLib, ff);

    const back = backs.addPage([A4.w, A4.h]);
    drawBackStrip(back, PDFLib, fb, { sheetNo: n, sheets });
    drawUpArrow(back, PDFLib, A4.w / 2, A4.h - 20 * MM, 120, orange);
    drawCentred(back, 'TEST SHEET', A4.w / 2, A4.h - 75 * MM, 28, fb.bold, ink);
    drawCentred(back, String(n), A4.w / 2, HALF + 40, 120, fb.bold, orange);
    drawCentred(back, 'BACK', A4.w / 2, HALF + 12, 22, fb.bold, ink);
  }
  return { fronts: await fronts.save(), backs: await backs.save() };
}
