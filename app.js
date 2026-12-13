import * as PDFLib from './vendor/pdf-lib.esm.min.js';
import * as pdfjs from './vendor/pdf.min.mjs';
import { buildBook, buildTestSheets, isCreditPage, planBook } from './impose.js';
import { BAKED_PROFILE } from './config.js';
import { turnPicture, finishPicture } from './pictures.js';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------- small key-value store (IndexedDB) so a book survives the app being closed mid-print
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('storybook-printer', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function kv(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(req && req.result);
    tx.onerror = () => reject(tx.error);
  });
}
const kvGet = (k) => kv('readonly', (s) => s.get(k));
const kvSet = (k, v) => kv('readwrite', (s) => s.put(v, k));

// ---------- printer profile
function loadProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem('printerProfile') || 'null');
    if (saved && saved.tested) return saved;
  } catch {}
  return { ...BAKED_PROFILE };
}
function saveProfile(p) {
  localStorage.setItem('printerProfile', JSON.stringify(p));
}
let profile = loadProfile();

// ---------- state
const state = {
  name: '', // file name
  title: '',
  bytes: null, // Uint8Array of the story
  pages: [], // { index, keep, credit }
  book: null, // { fronts, backs, sheets }
  test: null, // { fronts, backs }
  answers: {},
};

// ---------- screens
const STEP_LABEL = {
  side1: 'ready to print side 1',
  turn: 'side 1 printed, side 2 next',
  check: 'side 2 printed',
  finish: 'printed, ready to staple',
};

function show(name) {
  $$('[data-screen]').forEach((s) => (s.hidden = s.dataset.screen !== name));
  const reprint = $('#reprint');
  if (['turn', 'check', 'finish'].includes(name) && state.book) {
    $(`[data-screen="${name}"]`).appendChild(reprint);
    reprint.hidden = false;
  } else reprint.hidden = true;
  if (name === 'home') renderHome();
  if (name === 'test1' || name === 'test2') prepareTest();
  if (STEP_LABEL[name] && state.bytes) saveProgress(name);
  window.scrollTo(0, 0);
}

function busy(text) {
  $('#busy-text').textContent = text || 'Working...';
  $('#busy').hidden = !text;
}

function fail(err) {
  busy(null);
  console.error(err);
  alert(`Sorry, something went wrong:\n${err && err.message ? err.message : err}`);
}

// ---------- home
async function renderHome() {
  const card = $('#printer-card');
  if (profile.tested) {
    card.innerHTML = `<p class="ok">✓ Printer is set up</p>
      <p class="hint">${profile.printer || 'Your printer'}: printed sheets go back in printed side
      ${profile.backFace === 'up' ? 'UP' : 'DOWN'}.</p>
      <button class="link" data-go="test1">Redo the printer test</button>`;
  } else {
    card.innerHTML = `<p><strong>First time?</strong> Do the printer test once. It uses 2 sheets and
      teaches the app how your printer turns paper.</p>
      <button class="big" data-go="test1">Do the printer test</button>`;
  }
  const saved = await kvGet('progress').catch(() => null);
  const fresh = saved && Date.now() - saved.at < 3 * 24 * 3600 * 1000;
  $('#resume').hidden = !fresh;
  if (fresh) {
    $('#resume-title').textContent = saved.title;
    $('#resume-where').textContent = `Last time: ${STEP_LABEL[saved.step] || ''}`;
  }
}

async function saveProgress(step) {
  const selected = state.pages.filter((p) => p.keep).map((p) => p.index);
  await kvSet('progress', { name: state.name, title: state.title, bytes: state.bytes, selected, step, at: Date.now() }).catch(() => {});
}

async function resume() {
  const saved = await kvGet('progress');
  if (!saved) return show('home');
  busy('Opening your book...');
  try {
    state.name = saved.name;
    state.title = saved.title;
    state.bytes = saved.bytes;
    const pdf = await pdfjs.getDocument({ data: saved.bytes.slice() }).promise;
    state.pages = [...Array(pdf.numPages).keys()].map((i) => ({ index: i, keep: saved.selected.includes(i), credit: false }));
    await makeBook();
    busy(null);
    show(saved.step);
  } catch (e) {
    fail(e);
  }
}

// ---------- opening a story
function cleanTitle(fileName) {
  return fileName
    .replace(/\.pdf$/i, '')
    .replace(/^\d+[-_ ]*/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

async function openStory(file) {
  busy('Reading the story...');
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    state.name = file.name || 'story.pdf';
    state.bytes = bytes;
    state.book = null;
    const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    const thumbs = $('#thumbs');
    thumbs.innerHTML = '';
    state.pages = [];
    let firstLine = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const text = (await page.getTextContent()).items.map((t) => t.str).join(' ');
      if (i === 1) firstLine = ((await page.getTextContent()).items.find((t) => t.str.trim()) || {}).str || '';
      const credit = isCreditPage(text);
      const entry = { index: i - 1, keep: !credit, credit };
      state.pages.push(entry);

      const vp1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: 220 / vp1.width });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport: vp }).promise;

      const btn = document.createElement('button');
      btn.className = 'thumb';
      btn.type = 'button';
      btn.innerHTML = `<span class="tag">${i}</span>${credit ? '<span class="why">StoryWeaver credits, left out</span>' : ''}`;
      btn.prepend(canvas);
      btn.addEventListener('click', () => {
        entry.keep = !entry.keep;
        renderPages();
      });
      entry.el = btn;
      thumbs.appendChild(btn);
    }
    const isStoryWeaver = state.pages.some((p) => p.credit);
    state.title = (isStoryWeaver && firstLine.trim()) || cleanTitle(state.name);
    $('#book-title').textContent = state.title;
    renderPages();
    busy(null);
    show('pages');
  } catch (e) {
    fail(e);
  }
}

function renderPages() {
  for (const p of state.pages) p.el && p.el.classList.toggle('out', !p.keep);
  const n = state.pages.filter((p) => p.keep).length;
  const btn = $('#make-btn');
  btn.disabled = n === 0;
  if (!n) {
    $('#pages-summary').textContent = 'Pick at least one page.';
    return;
  }
  const { sheets } = planBook(n);
  $('#pages-summary').textContent = `${n} pages fit on ${sheets} A4 sheet${sheets > 1 ? 's' : ''}.`;
}

async function makeBook() {
  const selected = state.pages.filter((p) => p.keep).map((p) => p.index);
  state.book = await buildBook(PDFLib, state.bytes, selected, profile, { title: state.title });
  $$('.n-sheets').forEach((el) => (el.textContent = state.book.sheets));
  $$('.face-word').forEach((el) => (el.textContent = profile.backFace === 'up' ? 'pictures UP' : 'pictures DOWN'));
  renderTurn('#turn-steps', '#turn-pic', state.book.sheets, '#turn-tip');
  $('#finish-pic').innerHTML = finishPicture();
  const sel = $('#reprint-sheet');
  sel.innerHTML = '';
  for (let s = 1; s <= state.book.sheets; s++) sel.add(new Option(String(s), String(s)));
}

function renderTurn(listSel, picSel, sheets, tipSel) {
  const up = profile.backFace === 'up';
  const items = [
    up
      ? '<strong>Pictures UP.</strong> Do not flip the sheets.'
      : '<strong>Pictures DOWN.</strong> The blank side faces up.',
    '<strong>Arrow end goes in first:</strong> the end with the small ↑ <em>in first</em> mark in the corner.',
  ];
  if (sheets > 1) items.push(`<strong>Sheet 1 on top</strong>, then 2${sheets > 2 ? ', then 3' : ''}${sheets > 3 ? ' and so on' : ''} underneath. The sheet number is in the top corner.`);
  $(listSel).innerHTML = items.map((t) => `<li>${t}</li>`).join('');
  $(tipSel).innerHTML =
    sheets > 1
      ? up
        ? 'Easy way: sort them with the pictures up and sheet 1 on top.'
        : '<strong>Easy way:</strong> with the pictures up, sort them so sheet 1 is at the <strong>bottom</strong>. Then flip the whole pile over sideways, like turning a book page.'
      : up
        ? ''
        : '<strong>Easy way:</strong> flip the sheet over sideways, like turning a book page.';
  $(picSel).innerHTML = turnPicture(sheets, profile.backFace);
}

// ---------- printing
function fileStem() {
  return (state.title || 'story').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'story';
}

function filesFor(kind) {
  const stem = fileStem();
  switch (kind) {
    case 'fronts': return [state.book.fronts, `${stem}-side1.pdf`];
    case 'backs': return [state.book.backs, `${stem}-side2.pdf`];
    case 'test-fronts': return [state.test.fronts, 'printer-test-side1.pdf'];
    case 'test-backs': return [state.test.backs, 'printer-test-side2.pdf'];
  }
  throw new Error(`Unknown file ${kind}`);
}

function download(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Phones: hand the PDF to the share sheet (HP Smart, Print...). Computers: open it to print.
async function printPdf(bytes, name) {
  const file = new File([bytes], name, { type: 'application/pdf' });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const win = window.open(url, '_blank');
  if (!win) download(bytes, name);
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);
}

async function prepareTest() {
  if (!state.test) state.test = await buildTestSheets(PDFLib, profile.backFace);
  renderTurn('#test-turn-steps', '#test-turn-pic', 2, '#test-turn-tip');
}

// ---------- printer test answers
function answer(q, a, btn) {
  $$(`[data-q="${q}"] button`).forEach((b) => b.classList.toggle('picked', b === btn));
  state.answers[q] = a;
  if (q === 'where') {
    $('#q2').hidden = a === 'same';
    if (a === 'same') delete state.answers.way;
  }
  const res = $('#test-result');
  const { where, way } = state.answers;
  if (where === 'same') {
    profile = { ...profile, tested: false, backFace: profile.backFace === 'up' ? 'down' : 'up' };
    saveProfile(profile);
    state.test = null;
    res.hidden = false;
    res.innerHTML = `<p><strong>Got it.</strong> Your printer prints on the side facing
      ${profile.backFace === 'up' ? 'down' : 'up'}, so printed sheets must go back in printed side
      <strong>${profile.backFace === 'up' ? 'UP' : 'DOWN'}</strong>.</p>
      <p>Please do the test once more with 2 new sheets, to check the rest.</p>
      <button class="big primary" data-go="test1">Do the test again</button>`;
    return;
  }
  if (!where || !way) return;
  profile = {
    ...profile,
    tested: true,
    testedOn: new Date().toISOString().slice(0, 10),
    backsReversed: where === 'reversed',
    backsUpsideDown: way === 'down',
  };
  saveProfile(profile);
  const perfect = !profile.backsReversed && !profile.backsUpsideDown;
  res.hidden = false;
  res.innerHTML = `<p class="ok">✓ Printer is set up</p>
    <p>${perfect ? 'Your printer works the usual way.' : 'The app will now fix this for you automatically.'}
      From now on, follow the steps and the backs will match.</p>
    <p class="hint">Setup code: ${profile.backsReversed ? 'R' : 'N'}${profile.backsUpsideDown ? 'U' : 'S'}${profile.backFace === 'up' ? 'F' : 'D'}</p>
    <button class="big primary" data-go="home">Done</button>`;
}

// ---------- wiring
document.addEventListener('click', async (ev) => {
  const go = ev.target.closest('[data-go]');
  if (go) return show(go.dataset.go);

  const pr = ev.target.closest('[data-print]');
  const dl = ev.target.closest('[data-download]');
  if (pr || dl) {
    try {
      const kind = (pr || dl).dataset.print || (pr || dl).dataset.download;
      if (kind.startsWith('test') && !state.test) state.test = await buildTestSheets(PDFLib, profile.backFace);
      const [bytes, name] = filesFor(kind);
      return pr ? printPdf(bytes, name) : download(bytes, name);
    } catch (e) {
      return fail(e);
    }
  }

  const choice = ev.target.closest('.choices button');
  if (choice) return answer(choice.closest('.choices').dataset.q, choice.dataset.a, choice);
});

$('#file').addEventListener('change', (ev) => {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (f) openStory(f);
});

$('#make-btn').addEventListener('click', async () => {
  busy('Making your book...');
  try {
    await makeBook();
    busy(null);
    show('side1');
  } catch (e) {
    fail(e);
  }
});

$('#resume-btn').addEventListener('click', resume);
$('#went-wrong').addEventListener('click', () => ($('#wrong-help').hidden = false));

async function reprint(side) {
  try {
    busy('Making that sheet...');
    const selected = state.pages.filter((p) => p.keep).map((p) => p.index);
    const n = Number($('#reprint-sheet').value);
    const one = await buildBook(PDFLib, state.bytes, selected, profile, { title: state.title, onlySheet: n });
    busy(null);
    printPdf(side === 'front' ? one.fronts : one.backs, `${fileStem()}-sheet${n}-side${side === 'front' ? 1 : 2}.pdf`);
  } catch (e) {
    fail(e);
  }
}
$('#reprint-front').addEventListener('click', () => reprint('front'));
$('#reprint-back').addEventListener('click', () => reprint('back'));

// A story shared to the app from another app (Android share sheet) waits in the cache.
async function takeSharedFile() {
  if (!new URLSearchParams(location.search).has('shared') || !('caches' in window)) return false;
  history.replaceState(null, '', location.pathname);
  const cache = await caches.open('share-inbox');
  const res = await cache.match('shared-story');
  if (!res) return false;
  await cache.delete('shared-story');
  const name = decodeURIComponent(res.headers.get('x-file-name') || 'story.pdf');
  await openStory(new File([await res.blob()], name, { type: 'application/pdf' }));
  return true;
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
takeSharedFile().then((took) => took || show('home')).catch(fail);
