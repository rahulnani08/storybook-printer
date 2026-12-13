// node scripts/make-book.mjs <story.pdf> <outdir>  - builds print files the way the app does
import { readFile, writeFile } from 'node:fs/promises';
import * as PDFLib from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { buildBook, buildTestSheets, isCreditPage } from '../impose.js';
const [src, out] = process.argv.slice(2);
const bytes = await readFile(src);
const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
const keep = [];
for (let i = 1; i <= pdf.numPages; i++) {
  const t = (await (await pdf.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ');
  if (isCreditPage(t)) console.log('dropping page', i); else keep.push(i - 1);
}
const r = await buildBook(PDFLib, bytes, keep);
await writeFile(`${out}/side1-fronts.pdf`, r.fronts);
await writeFile(`${out}/side2-backs.pdf`, r.backs);
const t = await buildTestSheets(PDFLib);
await writeFile(`${out}/test-side1.pdf`, t.fronts);
await writeFile(`${out}/test-side2.pdf`, t.backs);
console.log(`kept ${keep.length} pages -> ${r.sheets} sheets`);
