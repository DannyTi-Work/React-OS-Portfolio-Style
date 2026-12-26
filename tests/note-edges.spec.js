import { test, expect } from "@playwright/test";

test("note: DB upgrade, empty state, flush on close", async ({ browser }) => {
const URL = process.env.APP_URL || 'http://127.0.0.1:4173/';
let failures = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}${cond ? '' : ' :: ' + extra}`);
  if (!cond) failures++;
}


// --- A. v1 database upgrade path ---
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('DannyOS_DB', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('TestUser', { keyPath: 'id', autoIncrement: true }).add({ name: 'John Doe' });
    };
    req.onsuccess = () => { req.result.close(); resolve(); };
    req.onerror = () => reject(req.error);
  }));
  await page.dblclick('#Note_Executable');
  await page.waitForSelector('#Note_App');
  await page.waitForSelector('.Note_Read_Heading');
  const info = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('DannyOS_DB'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const notes = await new Promise((res, rej) => { const r = db.transaction('notes').objectStore('notes').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const result = { version: db.version, stores: Array.from(db.objectStoreNames), notes };
    db.close();
    return result;
  });
  check('v1 -> v2 upgrade seeds welcome note', info.version === 2 && info.notes.length === 1 && info.notes[0].title === 'Welcome', JSON.stringify(info));
  check('v1 TestUser store removed on upgrade', !info.stores.includes('TestUser'), JSON.stringify(info.stores));
  check('no errors during upgrade', errors.length === 0, JSON.stringify(errors));
  await context.close();
}

// --- B. flush pending edit on window close; create note from empty state; reopen ---
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.dblclick('#Note_Executable');
  await page.waitForSelector('#Note_App');
  await page.waitForSelector('.Note_Read_Heading');

  // delete welcome via select mode
  page.once('dialog', d => d.accept());
  await page.click('.Note_Sidebar_Toolbar button:has-text("Select")');
  await page.locator('.Note_Select_Checkbox').first().check();
  await page.click('.Note_Sidebar_Toolbar button:has-text("Delete (1)")');
  await page.waitForTimeout(300);
  check('empty state after deleting last note', (await page.locator('.Note_Empty_State').innerText()).includes('No note selected'));
  check('Select button disabled when no notes', await page.locator('.Note_Sidebar_Toolbar button:has-text("Select")').isDisabled());

  // create from empty state
  await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
  await page.waitForSelector('.Note_Title_Input');
  check('can create note from empty state in edit mode', (await page.locator('.Note_Title_Input').inputValue()) === 'Untitled');
  await page.keyboard.type('Unsaved Draft');
  await page.fill('.Note_Content_Input', 'draft body before close');
  // click close immediately (before 450ms debounce)
  await page.click('#Note_App .action_close');
  await page.waitForTimeout(700);
  check('window closed (Note_App unmounted)', (await page.locator('#Note_App').count()) === 0);
  const saved = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const r = indexedDB.open('DannyOS_DB'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const notes = await new Promise((res, rej) => { const r = db.transaction('notes').objectStore('notes').getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    db.close();
    return notes;
  });
  check('pending edit flushed to IndexedDB on window close', saved.length === 1 && saved[0].title === 'Unsaved Draft' && saved[0].content === 'draft body before close', JSON.stringify(saved));

  // reopen -> shows saved note in read mode
  await page.dblclick('#Note_Executable');
  await page.waitForSelector('#Note_App');
  await page.waitForSelector('.Note_Read_Heading');
  check('reopened Note window shows saved note in Read mode', (await page.locator('.Note_Read_Heading').innerText()) === 'Unsaved Draft' && (await page.locator('.Note_Read').innerText()).includes('draft body before close'));
  check('sidebar open again by default after reopen', (await page.locator('.sidebar').count()) === 1);
  check('no runtime errors in edge flow', errors.length === 0, JSON.stringify(errors));
  await context.close();
}

expect(failures, `${failures} check(s) failed`).toBe(0);
});

