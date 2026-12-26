import os from "node:os";
import path from "node:path";
import { test, expect } from "@playwright/test";
import fs from 'fs';

test("note: drafts, visibility flush, rect clamp, image batch validation", async ({ browser }) => {

const URL = process.env.APP_URL || 'http://127.0.0.1:4173/';
const IMG_PATH = path.resolve("public/Assets/Image/Note/me.jpg");
const TXT_PATH = path.join(os.tmpdir(), "danny-os-not-image.txt");
const BIG_PATH = path.join(os.tmpdir(), "danny-os-big-image.png");
fs.writeFileSync(TXT_PATH, 'not an image');
fs.writeFileSync(BIG_PATH, Buffer.alloc(10 * 1024 * 1024 + 1));

let failures = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}${cond ? '' : ' :: ' + extra}`);
  if (!cond) failures++;
}

async function readDB(page) {
  return page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('DannyOS_DB'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const all = (s) => new Promise((res, rej) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const out = { notes: await all('notes'), images: (await all('noteImages')).map(i => ({ id: i.id, noteId: i.noteId, createdAt: i.createdAt })) };
    db.close();
    return out;
  });
}
async function openNote(page) {
  await page.dblclick('#Note_Executable');
  await page.waitForSelector('#Note_App');
  await page.waitForTimeout(300);
}

// 1. Reload right after typing (inside debounce window) keeps edits
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForSelector('.Note_Title_Input');
  await page.keyboard.type('Reload Fix');
  await page.fill('.Note_Content_Input', 'baseline');
  await page.waitForTimeout(700);
  await page.fill('.Note_Content_Input', 'typed right before reload');
  await page.reload({ waitUntil: 'networkidle' });
  await openNote(page);
  await page.waitForSelector('.Note_Read_Heading');
  const db = await readDB(page);
  const note = db.notes.find(n => n.title === 'Reload Fix');
  check('edit typed inside debounce window survives immediate reload', note?.content === 'typed right before reload', JSON.stringify(note?.content));
  await ctx.close();
}

// 2. Image cut/restore survives save and reload
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForSelector('.Note_Title_Input');
  await page.keyboard.type('Img Restore');
  await page.setInputFiles('.Note_Image_Button input[type=file]', IMG_PATH);
  await page.waitForFunction(() => !document.querySelector('.Note_Image_Button')?.innerText.includes('Adding'));
  await page.waitForTimeout(300);
  const withImg = await page.inputValue('.Note_Content_Input');
  check('image uploaded', withImg.includes('note-image:'), withImg);
  await page.fill('.Note_Content_Input', 'temporarily removed image');
  await page.waitForTimeout(750);
  let db = await readDB(page);
  check('image retained after removing markdown + autosave', db.images.length === 1, JSON.stringify(db.images));
  await page.fill('.Note_Content_Input', withImg);
  await page.waitForTimeout(750);
  await page.reload({ waitUntil: 'networkidle' });
  await openNote(page);
  await page.waitForSelector('.Note_Read_Heading');
  await page.waitForSelector('.Note_Read img.Note_Markdown_Image');
  await page.waitForFunction(() => {
    const img = document.querySelector('.Note_Read img.Note_Markdown_Image');
    return img && img.complete && img.naturalWidth > 0;
  });
  db = await readDB(page);
  check('after restore + reload image still stored and renders', db.images.length === 1 && (await page.locator('.Note_Missing_Image').count()) === 0 && (await page.locator('.Note_Read img.Note_Markdown_Image').count()) === 1);
  await ctx.close();
}

// 3. Blank note reuse
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForSelector('.Note_Title_Input');
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForTimeout(300);
  let db = await readDB(page);
  const blanks = db.notes.filter(n => n.title === 'Untitled' && n.content === '');
  check('second New Note reuses blank Untitled (no duplicate)', blanks.length === 1 && db.notes.length === 2, JSON.stringify(db.notes.map(n => n.title)));
  const active = await page.evaluate(() => ({ cls: document.activeElement?.className, val: document.activeElement?.value, s: document.activeElement?.selectionStart, e: document.activeElement?.selectionEnd }));
  check('reused blank note title focused and selected', active.cls === 'Note_Title_Input' && active.val === 'Untitled' && active.s === 0 && active.e === 8, JSON.stringify(active));
  await page.keyboard.type('Real Note');
  await page.waitForTimeout(700);
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForTimeout(400);
  db = await readDB(page);
  check('New Note after real note creates a new blank note', db.notes.length === 3 && db.notes.filter(n => n.title === 'Untitled').length === 1, JSON.stringify(db.notes.map(n => n.title)));
  await ctx.close();
}

// 4. Window fits above Taskbar across viewport sizes
for (const [w, h] of [[1366, 768], [1440, 900], [1920, 1080]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  const m = await page.evaluate(() => {
    const win = document.querySelector('#Note_App').getBoundingClientRect();
    const task = document.querySelector('.Taskbar_Container').getBoundingClientRect();
    return { winBottom: win.bottom, winHeight: win.height, taskTop: task.top };
  });
  check(`Note window fits above Taskbar at ${w}x${h}`, m.winBottom <= m.taskTop + 1 && m.winHeight > 300, JSON.stringify(m));
  await ctx.close();
}

// 5. Image upload error messages + recovery
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForSelector('.Note_Title_Input');
  await page.setInputFiles('.Note_Image_Button input[type=file]', TXT_PATH);
  await page.waitForSelector('.Note_Error');
  check('non-image rejected with clear message', (await page.locator('.Note_Error').innerText()) === 'Only image files can be added.', await page.locator('.Note_Error').innerText());
  await page.setInputFiles('.Note_Image_Button input[type=file]', BIG_PATH);
  await page.waitForTimeout(400);
  check('oversized image rejected with clear message', (await page.locator('.Note_Error').innerText()) === 'Images must be 10 MB or smaller.', await page.locator('.Note_Error').innerText());
  let db = await readDB(page);
  check('rejected uploads stored nothing', db.images.length === 0, JSON.stringify(db.images));
  await page.setInputFiles('.Note_Image_Button input[type=file]', IMG_PATH);
  await page.waitForFunction(() => !document.querySelector('.Note_Image_Button')?.innerText.includes('Adding'));
  await page.waitForTimeout(400);
  db = await readDB(page);
  check('valid image after error succeeds and clears banner', db.images.length === 1 && (await page.locator('.Note_Error').count()) === 0, JSON.stringify(db.images));
  await ctx.close();
}

// 6. Old orphan images swept on Note open; recent and referenced ones kept
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.waitForSelector('.Note_Read_Heading');
  await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('DannyOS_DB'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const note = (await new Promise((res, rej) => { const r = db.transaction('notes').objectStore('notes').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }))[0];
    const day = 24 * 60 * 60 * 1000;
    const putImage = (id, createdAt) => new Promise((res, rej) => {
      const tx = db.transaction('noteImages', 'readwrite');
      tx.objectStore('noteImages').put({ id, noteId: note.id, name: id, type: 'image/png', blob: new Blob(['x'], { type: 'image/png' }), createdAt });
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
    await putImage('old-orphan', Date.now() - 2 * day);
    await putImage('new-orphan', Date.now());
    await putImage('old-referenced', Date.now() - 2 * day);
    await new Promise((res, rej) => {
      const tx = db.transaction('notes', 'readwrite');
      tx.objectStore('notes').put({ ...note, content: note.content + '\n\n![ref](note-image:old-referenced)' });
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
    db.close();
  });
  await page.reload({ waitUntil: 'networkidle' });
  await openNote(page);
  await page.waitForTimeout(900);
  const db = await readDB(page);
  const ids = db.images.map(i => i.id).sort();
  check('orphan cleanup removes old unreferenced, keeps recent + referenced', ids.join(',') === 'new-orphan,old-referenced', JSON.stringify(ids));
  await ctx.close();
}

// 7. Responsive clamp for restored + live-resized windows
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.click('#Note_App .action_close');
  await page.waitForSelector('#Note_App', { state: 'detached' });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(100);
  await page.dblclick('#Note_Executable');
  await page.waitForSelector('#Note_App');
  await page.waitForTimeout(350);
  let m = await page.evaluate(() => {
    const w = document.querySelector('#Note_App').getBoundingClientRect();
    const t = document.querySelector('.Taskbar_Container').getBoundingClientRect();
    return { top: w.top, bottom: w.bottom, left: w.left, right: w.right, taskTop: t.top, vw: window.innerWidth };
  });
  check('restored Note rect clamped above Taskbar after viewport shrink', m.bottom <= m.taskTop + 1 && m.top >= 0 && m.left >= 0 && m.right <= m.vw + 1, JSON.stringify(m));
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.waitForTimeout(250);
  m = await page.evaluate(() => {
    const w = document.querySelector('#Note_App').getBoundingClientRect();
    const t = document.querySelector('.Taskbar_Container').getBoundingClientRect();
    return { top: w.top, bottom: w.bottom, left: w.left, right: w.right, taskTop: t.top, vw: window.innerWidth };
  });
  check('resizing viewport while open re-clamps Note above Taskbar', m.bottom <= m.taskTop + 1 && m.top >= 0 && m.left >= 0 && m.right <= m.vw + 1, JSON.stringify(m));
  await ctx.close();
}

// 8. Failed draft reconciliation keeps the draft; next open restores it
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const origPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (sessionStorage.getItem('failNotePut') === '1' && this.name === 'notes') {
        throw new DOMException('Simulated quota failure', 'QuotaExceededError');
      }
      return origPut.apply(this, args);
    };
  });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForSelector('.Note_Title_Input');
  await page.keyboard.type('Draft Fail');
  await page.fill('.Note_Content_Input', 'baseline content');
  await page.waitForTimeout(700);
  await page.fill('.Note_Content_Input', 'unsaved draft must survive');
  await page.evaluate(() => sessionStorage.setItem('failNotePut', '1'));
  await page.reload({ waitUntil: 'networkidle' });
  await openNote(page);
  await page.waitForTimeout(500);
  let db = await readDB(page);
  const note = db.notes.find(n => n.title === 'Draft Fail');
  const draft = await page.evaluate(() => localStorage.getItem('DannyOS_Note_Draft'));
  const errorVisible = (await page.locator('.Note_Error').count()) > 0;
  check('failed draft reconcile keeps draft and shows stored note content', note?.content === 'baseline content' && !!draft && draft.includes('unsaved draft must survive') && errorVisible, JSON.stringify({ stored: note?.content, draft, errorVisible }));
  await page.evaluate(() => sessionStorage.removeItem('failNotePut'));
  await page.reload({ waitUntil: 'networkidle' });
  await openNote(page);
  await page.waitForSelector('.Note_Read_Heading');
  await page.waitForTimeout(400);
  db = await readDB(page);
  const restored = db.notes.find(n => n.title === 'Draft Fail');
  const draftAfter = await page.evaluate(() => localStorage.getItem('DannyOS_Note_Draft'));
  check('next open reconciles draft into IndexedDB and clears it', restored?.content === 'unsaved draft must survive' && draftAfter === null, JSON.stringify({ stored: restored?.content, draftAfter }));
  await ctx.close();
}

// 9. visibilitychange flush updates state, timestamp, and draft
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForSelector('.Note_Title_Input');
  await page.keyboard.type('Visibility Flush');
  await page.waitForTimeout(700);
  await page.waitForTimeout(1100);
  const beforeDate = await page.locator('.Note_Content_Date').innerText();
  await page.fill('.Note_Content_Input', 'saved by visibilitychange');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(500);
  const db = await readDB(page);
  const note = db.notes.find(n => n.title === 'Visibility Flush');
  const draft = await page.evaluate(() => localStorage.getItem('DannyOS_Note_Draft'));
  const afterDate = await page.locator('.Note_Content_Date').innerText();
  check('visibilitychange flush saves content, clears draft, updates displayed date/time', note?.content === 'saved by visibilitychange' && draft === null && afterDate !== beforeDate, JSON.stringify({ content: note?.content, draft, beforeDate, afterDate }));
  await ctx.close();
}

// 10. Image validation keeps pending timer and rejects batches atomically
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle' });
  await openNote(page);
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForSelector('.Note_Title_Input');
  await page.keyboard.type('Timer Kept');
  await page.fill('.Note_Content_Input', 'pending edit');
  // Dispatch invalid file change without focusing the input (no blur flush)
  await page.evaluate(() => {
    const input = document.querySelector('.Note_Image_Button input[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File(['not an image'], 'not-image.txt', { type: 'text/plain' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForSelector('.Note_Error');
  await page.waitForTimeout(700);
  let db = await readDB(page);
  const note = db.notes.find(n => n.title === 'Timer Kept');
  check('invalid upload does not cancel pending auto-save', note?.content === 'pending edit', JSON.stringify(note?.content));
  check('non-image upload error still shown', (await page.locator('.Note_Error').innerText()) === 'Only image files can be added.');
  await page.evaluate(() => {
    const input = document.querySelector('.Note_Image_Button input[type=file]');
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array([137, 80])], 'good.png', { type: 'image/png' }));
    dt.items.add(new File(['not an image'], 'bad.txt', { type: 'text/plain' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForTimeout(500);
  db = await readDB(page);
  const contentNow = await page.locator('.Note_Content_Input').inputValue();
  check('mixed valid+invalid batch stores no images and inserts no markdown', db.images.length === 0 && contentNow === 'pending edit', JSON.stringify({ images: db.images.length, contentNow }));
  await ctx.close();
}

expect(failures, `${failures} check(s) failed`).toBe(0);
});

