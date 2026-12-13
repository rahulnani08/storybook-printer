import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PDFLib from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { planBook, buildBook, buildTestSheets, isCreditPage, cellBox, fitInto, A4, HALF, GUTTER } from '../impose.js';

// A fake story: n landscape pages, each saying "PAGE k".
async function fakeStory(n) {
  const doc = await PDFLib.PDFDocument.create();
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) {
    const p = doc.addPage([842, 595]);
    p.drawText(`PAGE ${i}`, { x: 100, y: 300, size: 40, font });
  }
  return doc.save();
}

async function pageTexts(bytes) {
  const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const out = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const tc = await (await pdf.getPage(i)).getTextContent();
    out.push(tc.items.map((t) => t.str).join(' '));
  }
  return out;
}

// Story pages on a page, top half first.
function storyPagesOn(text) {
  return [...text.matchAll(/PAGE (\d+)/g)].map((m) => Number(m[1]));
}

test('every page appears once and cut-and-stack gives reading order', () => {
  for (let n = 1; n <= 24; n++) {
    const { sheets, leaves, plan } = planBook(n);
    assert.equal(leaves, Math.ceil(n / 2));
    assert.equal(sheets, Math.ceil(leaves / 2));
    // Tear every sheet; top halves (sheet 1 first) on top of bottom halves.
    const stack = [...plan.map((p) => p.front.top), ...plan.map((p) => p.front.bottom)];
    const backs = [...plan.map((p) => p.back.top), ...plan.map((p) => p.back.bottom)];
    const reading = [];
    stack.forEach((f, i) => reading.push(f.page, backs[i].page));
    assert.deepEqual(reading.filter((p) => p != null), [...Array(n).keys()], `n=${n}`);
    // Front and back of one half are the same leaf.
    for (const p of plan) {
      assert.equal(p.front.top.leaf, p.back.top.leaf);
      assert.equal(p.front.bottom.leaf, p.back.bottom.leaf);
    }
  }
});

test('nine pages make three sheets with one blank half', () => {
  const { sheets, plan } = planBook(9);
  assert.equal(sheets, 3);
  assert.deepEqual(
    plan.map((p) => [p.front.top.page, p.back.top.page, p.front.bottom.page, p.back.bottom.page]),
    [
      [0, 1, 6, 7],
      [2, 3, 8, null],
      [4, 5, null, null],
    ],
  );
});

test('the staple margin is on the left of fronts and the right of backs', () => {
  const f = fitInto(cellBox('top', 'front'), 842, 595);
  const b = fitInto(cellBox('top', 'back'), 842, 595);
  assert.ok(f.x >= GUTTER - 0.01, 'front clears the staple edge');
  assert.ok(A4.w - (b.x + b.w) >= GUTTER - 0.01, 'back clears the staple edge');
  assert.ok(f.y >= HALF && f.y + f.h <= A4.h, 'top cell stays in the top half');
  assert.ok(Math.abs(f.w / f.h - 842 / 595) < 1e-9, 'aspect kept');
  assert.ok(f.scale > 0.55 && f.scale < 0.66, `scale ${f.scale}`);
});

test('fronts and backs put the right pages on the right sheets', async () => {
  const story = await fakeStory(9);
  const { fronts, backs } = await buildBook(PDFLib, story, [...Array(9).keys()]);
  const ft = await pageTexts(fronts);
  const bt = await pageTexts(backs);
  assert.equal(ft.length, 3);
  assert.equal(bt.length, 3);
  assert.deepEqual(ft.map(storyPagesOn), [[1, 7], [3, 9], [5]]);
  assert.deepEqual(bt.map(storyPagesOn), [[2, 8], [4], [6]]);
  ft.forEach((t, i) => assert.match(t, new RegExp(`SHEET ${i + 1} of 3`)));
  assert.match(ft[0], /sheet 1 on top/);
  assert.match(ft[0], /printed side DOWN/);
  assert.match(ft[0], /THIS EDGE GOES INTO THE PRINTER FIRST/);
});

test('reversed printers get the backs last sheet first', async () => {
  const story = await fakeStory(9);
  const profile = { backsReversed: true, backsUpsideDown: false, backFace: 'down' };
  const { backs } = await buildBook(PDFLib, story, [...Array(9).keys()], profile);
  const bt = await pageTexts(backs);
  assert.deepEqual(bt.map((t) => t.match(/SHEET (\d)/)[1]), ['3', '2', '1']);
});

test('upside-down printers get rotated backs', async () => {
  const story = await fakeStory(4);
  const profile = { backsReversed: false, backsUpsideDown: true, backFace: 'down' };
  const { backs } = await buildBook(PDFLib, story, [0, 1, 2, 3], profile);
  const pdf = await getDocument({ data: new Uint8Array(backs), verbosity: 0 }).promise;
  const tc = await (await pdf.getPage(1)).getTextContent();
  const label = tc.items.find((t) => /SHEET 1/.test(t.str));
  // Rotated 180: text runs right-to-left (a = -1) and sits near the bottom.
  assert.ok(label.transform[0] < 0, 'text is rotated');
  assert.ok(label.transform[5] < A4.h / 2, 'label moved to the other edge');
});

test('face-up printers are told to load printed side up', async () => {
  const story = await fakeStory(2);
  const { fronts } = await buildBook(PDFLib, story, [0, 1], { ...{ backsReversed: false, backsUpsideDown: false }, backFace: 'up' });
  assert.match((await pageTexts(fronts))[0], /printed side UP/);
});

test('reprinting one sheet gives just that sheet', async () => {
  const story = await fakeStory(9);
  const { fronts, backs } = await buildBook(PDFLib, story, [...Array(9).keys()], undefined, { onlySheet: 2 });
  const ft = await pageTexts(fronts);
  const bt = await pageTexts(backs);
  assert.equal(ft.length, 1);
  assert.deepEqual(storyPagesOn(ft[0]), [3, 9]);
  assert.deepEqual(storyPagesOn(bt[0]), [4]);
  assert.match(ft[0], /SHEET 2 of 3/);
});

test('StoryWeaver credit pages are recognised', () => {
  assert.ok(isCreditPage("This book was made possible by Pratham Books' StoryWeaver platform. Content under Creative"));
  assert.ok(isCreditPage('This is a Level 1 book for children who can read easy words'));
  assert.ok(!isCreditPage('8/9 Leela can’t wait to ride to school now!'));
  assert.ok(!isCreditPage(''));
});

test('test sheets: two fronts and two backs', async () => {
  const { fronts, backs } = await buildTestSheets(PDFLib);
  const ft = await pageTexts(fronts);
  const bt = await pageTexts(backs);
  assert.equal(ft.length, 2);
  assert.equal(bt.length, 2);
  assert.match(ft[1], /FRONT/);
  assert.match(bt[0], /BACK/);
});
