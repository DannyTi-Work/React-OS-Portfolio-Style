import path from "node:path";
import { test, expect } from "@playwright/test";

test("note: persistence, markdown, images, sidebar, delete", async ({ browser }, testInfo) => {

const URL = process.env.APP_URL || 'http://127.0.0.1:4173/';
const IMG_PATH = path.resolve("public/Assets/Image/Note/me.jpg");

const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });

let failures = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}${cond ? '' : ' :: ' + extra}`);
  if (!cond) failures++;
}

async function dbInfo() {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('DannyOS_DB');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const readAll = (store) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const result = {
      version: db.version,
      stores: Array.from(db.objectStoreNames),
      notes: await readAll('notes'),
      images: (await readAll('noteImages')).map(({ blob, ...rest }) => ({ ...rest, blobSize: blob?.size })),
    };
    db.close();
    return result;
  });
}

async function openNote() {
  await page.dblclick('#Note_Executable');
  await page.waitForSelector('#Note_App');
  await page.waitForTimeout(300);
}

// 1. Fresh app, seed welcome note
await page.goto(URL, { waitUntil: 'networkidle' });
await openNote();
await page.waitForSelector('.Note_Read_Heading');
check('welcome note seeded and title shown', (await page.locator('.Note_Read_Heading').innerText()) === 'Welcome');
check('welcome markdown rendered (list items)', (await page.locator('.Note_Read li').count()) === 4, String(await page.locator('.Note_Read li').count()));
let info = await dbInfo();
check('DB version 2 with notes+noteImages stores', info.version === 2 && info.stores.includes('notes') && info.stores.includes('noteImages'), JSON.stringify({v: info.version, s: info.stores}));
check('exactly one seeded note', info.notes.length === 1 && info.notes[0].title === 'Welcome');
check('legacy TestUser store dropped', !info.stores.includes('TestUser'));
await page.screenshot({ path: testInfo.outputPath('01_welcome_read.png') });

// 2. Create new note -> Edit mode title focused & selected
await page.click('.Note_Sidebar_Toolbar button:has-text("+ New Note")');
await page.waitForSelector('.Note_Title_Input');
check('new note opens in Edit mode', (await page.locator('.Note_Title_Input').count()) === 1);
const activeInfo = await page.evaluate(() => ({
  cls: document.activeElement?.className,
  val: document.activeElement?.value,
  selStart: document.activeElement?.selectionStart,
  selEnd: document.activeElement?.selectionEnd,
}));
check('title input focused with selected "Untitled"', activeInfo.cls === 'Note_Title_Input' && activeInfo.val === 'Untitled' && activeInfo.selStart === 0 && activeInfo.selEnd === 8, JSON.stringify(activeInfo));
await page.keyboard.type('My First Note');
const md = '## Heading Two\n\nSome **bold** text and a [link](https://example.com).\n\n- alpha\n- beta';
await page.fill('.Note_Content_Input', md);
await page.waitForTimeout(750);
info = await dbInfo();
let mine = info.notes.find(n => n.title === 'My First Note');
check('autosave persisted new note', !!mine && mine.content === md, JSON.stringify(info.notes.map(n => ({t: n.title, c: n.content}))));
check('note has 2 notes in DB', info.notes.length === 2);
check('updatedAt > createdAt after save', mine && mine.updatedAt > mine.createdAt, JSON.stringify({c: mine?.createdAt, u: mine?.updatedAt}));
const toolbarDate = await page.locator('.Note_Content_Date').innerText();
check('toolbar shows date/time', /^\[ \d{2}\/\d{2}\/\d{4} \| \d{2}:\d{2}:\d{2} \]$/.test(toolbarDate), toolbarDate);
await page.screenshot({ path: testInfo.outputPath('02_new_note_edit.png') });

// 3. Toggle Read renders markdown
await page.click('.Note_Content_Toolbar button:has-text("Read")');
await page.waitForSelector('.Note_Read');
check('Read mode shows markdown h2', (await page.locator('.Note_Read h2').innerText()) === 'Heading Two');
check('Read mode shows bold', (await page.locator('.Note_Read strong').innerText()) === 'bold');
check('Read mode link rendered with href and no forced new tab', (await page.locator('.Note_Read a').getAttribute('href')) === 'https://example.com' && (await page.locator('.Note_Read a').getAttribute('target')) === null);
check('Read heading shows note title', (await page.locator('.Note_Read_Heading').innerText()) === 'My First Note');
check('toolbar button now says Edit', (await page.locator('.Note_Content_Toolbar button').first().innerText()) === 'Edit');
await page.screenshot({ path: testInfo.outputPath('03_note_read.png') });

// 4. Reload page => persistence
await page.reload({ waitUntil: 'networkidle' });
await openNote();
await page.waitForSelector('.Note_Read_Heading');
check('after reload first note (most recent) is My First Note', (await page.locator('.Note_Read_Heading').innerText()) === 'My First Note');
check('sidebar lists 2 notes after reload', (await page.locator('.Note_List_Item').count()) === 2);
check('after reload opens in Read mode', (await page.locator('.Note_Read').count()) === 1);

// 5. Edit + image upload
await page.click('.Note_Content_Toolbar button:has-text("Edit")');
await page.waitForSelector('.Note_Content_Input');
await page.setInputFiles('.Note_Image_Button input[type=file]', IMG_PATH);
await page.waitForFunction(() => !document.querySelector('.Note_Image_Button')?.innerText.includes('Adding'));
await page.waitForTimeout(400);
const contentAfterUpload = await page.inputValue('.Note_Content_Input');
const imgMatch = contentAfterUpload.match(/!\[me\.jpg\]\(note-image:([A-Za-z0-9_-]+)\)/);
check('image markdown inserted with note-image ref', !!imgMatch, contentAfterUpload);
check('editor content not bloated with base64', !contentAfterUpload.includes('data:image'));
info = await dbInfo();
check('image stored in noteImages', info.images.length === 1 && info.images[0].noteId === mine.id, JSON.stringify(info.images));
check('note content saved with image ref', info.notes.find(n => n.id === mine.id).content === contentAfterUpload);
await page.click('.Note_Content_Toolbar button:has-text("Read")');
await page.waitForSelector('.Note_Read');
await page.waitForSelector('.Note_Read img.Note_Markdown_Image');
await page.waitForFunction(() => {
  const img = document.querySelector('.Note_Read img.Note_Markdown_Image');
  return img && img.complete && img.naturalWidth > 0;
});
const imgSrc = await page.locator('.Note_Read img.Note_Markdown_Image').getAttribute('src');
check('image rendered from blob URL', imgSrc.startsWith('blob:'), imgSrc);
await page.screenshot({ path: testInfo.outputPath('04_note_with_image.png') });

// 6. Temporarily removing image markdown must NOT sweep the image on save
await page.click('.Note_Content_Toolbar button:has-text("Edit")');
await page.fill('.Note_Content_Input', 'text only, image temporarily cut');
await page.waitForTimeout(750);
info = await dbInfo();
check('unreferenced image kept on save (not swept mid-edit)', info.images.length === 1, JSON.stringify(info.images));
check('content saved without image', info.notes.find(n => n.id === mine.id).content === 'text only, image temporarily cut');

await page.fill('.Note_Content_Input', contentAfterUpload);
await page.waitForTimeout(750);
info = await dbInfo();
check('image still stored after restoring reference', info.images.length === 1, JSON.stringify(info.images));
await page.click('.Note_Content_Toolbar button:has-text("Read")');
await page.waitForSelector('.Note_Read');
await page.waitForSelector('.Note_Read img.Note_Markdown_Image');
await page.waitForFunction(() => {
  const img = document.querySelector('.Note_Read img.Note_Markdown_Image');
  return img && img.complete && img.naturalWidth > 0;
});
check('restored image renders in Read mode', (await page.locator('.Note_Read img.Note_Markdown_Image').count()) === 1 && (await page.locator('.Note_Missing_Image').count()) === 0);
await page.click('.Note_Content_Toolbar button:has-text("Edit")');
await page.waitForSelector('.Note_Content_Input');
await page.fill('.Note_Content_Input', md);
await page.waitForTimeout(750);
info = await dbInfo();
check('image still owned by note after content reverted', info.images.length === 1);

// 7. Sidebar collapse toggles fully, toggle lives in title bar
await page.click('.Note_Title_Action .action_sidebar');
await page.waitForTimeout(150);
check('sidebar collapsed (hidden)', (await page.locator('.sidebar').count()) === 0);
check('display marked data-sidebar-hidden and keeps _Display class', (await page.locator('.Note_Display[data-sidebar-hidden="true"]').count()) === 1);
const collapsedDisplayStyle = await page.evaluate(() => {
  const el = document.querySelector('.Note_Display');
  const cs = getComputedStyle(el);
  return { paddingTop: parseFloat(cs.paddingTop), paddingLeft: parseFloat(cs.paddingLeft), cols: cs.gridTemplateColumns };
});
check('collapsed display keeps global _Display padding', collapsedDisplayStyle.paddingTop > 0 && collapsedDisplayStyle.paddingLeft > 0, JSON.stringify(collapsedDisplayStyle));
await page.screenshot({ path: testInfo.outputPath('05_sidebar_collapsed.png') });
await page.click('.Note_Title_Action .action_sidebar');
await page.waitForTimeout(150);
check('sidebar restored', (await page.locator('.sidebar').count()) === 1);

// 8. Selection mode + cancel + confirm decline + confirm accept
await page.click('.Note_Sidebar_Toolbar button:has-text("Select")');
check('select mode shows checkboxes', (await page.locator('.Note_Select_Checkbox').count()) === 2);
check('delete disabled with 0 selected', await page.locator('.Note_Sidebar_Toolbar button:has-text("Delete (0)")').isDisabled());
await page.click('.Note_Sidebar_Toolbar button:has-text("Cancel")');
check('cancel hides checkboxes', (await page.locator('.Note_Select_Checkbox').count()) === 0);
await page.click('.Note_Sidebar_Toolbar button:has-text("Select")');
await page.locator('.Note_Select_Checkbox').nth(0).check();
await page.locator('.Note_Select_Checkbox').nth(1).check();
check('delete count shows 2', (await page.locator('.Note_Sidebar_Toolbar button:has-text("Delete (2)")').count()) === 1);
await page.screenshot({ path: testInfo.outputPath('06_select_mode.png') });
// decline first
let dialogMsg = '';
page.once('dialog', async d => { dialogMsg = d.message(); await d.dismiss(); });
await page.click('.Note_Sidebar_Toolbar button:has-text("Delete (2)")');
await page.waitForTimeout(300);
check('confirm dialog shown', dialogMsg.includes('Delete 2 notes?'), dialogMsg);
info = await dbInfo();
check('declined delete keeps notes + images', info.notes.length === 2 && info.images.length === 1, JSON.stringify({n: info.notes.length, i: info.images.length}));
check('still in select mode after decline', (await page.locator('.Note_Select_Checkbox').count()) === 2);
// accept
page.once('dialog', async d => { dialogMsg = d.message(); await d.accept(); });
await page.click('.Note_Sidebar_Toolbar button:has-text("Delete (2)")');
await page.waitForTimeout(600);
info = await dbInfo();
check('delete removes all notes', info.notes.length === 0, JSON.stringify(info.notes));
check('delete removes owned images', info.images.length === 0, JSON.stringify(info.images));
check('empty sidebar state shown', (await page.locator('.Note_List_Empty').innerText()) === 'No notes yet');
check('empty content state shown', (await page.locator('.Note_Empty_State').innerText()).includes('No note selected'));
check('exited select mode', (await page.locator('.Note_Select_Checkbox').count()) === 0 && (await page.locator('.Note_Sidebar_Toolbar button:has-text("Select")').count()) === 1);
await page.screenshot({ path: testInfo.outputPath('07_empty_state.png') });

// 9. Reload after deleting all => no re-seed
await page.reload({ waitUntil: 'networkidle' });
await openNote();
await page.waitForTimeout(300);
info = await dbInfo();
check('no re-seed after deleting all and reloading', info.notes.length === 0, JSON.stringify(info.notes));
check('empty state after reload', (await page.locator('.Note_Empty_State').innerText()).includes('No note selected'));

check('no console/page errors', errors.length === 0, JSON.stringify(errors));
expect(failures, `${failures} check(s) failed`).toBe(0);
});

