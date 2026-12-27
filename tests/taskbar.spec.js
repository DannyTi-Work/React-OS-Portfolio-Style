import { test, expect } from "@playwright/test";

test("taskbar: start menu, opened apps, focus, ordering", async ({ browser }, testInfo) => {

const URL = process.env.APP_URL || 'http://127.0.0.1:4173/';
let failures = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}: ${name}${cond ? '' : ' :: ' + extra}`);
  if (!cond) failures++;
}

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

const entryIds = async () => page.locator('.Taskbar_Application_Entry').evaluateAll(els => els.map(el => el.dataset.appId));
const activeIds = async () => page.locator('.Taskbar_Application_Entry_Active').evaluateAll(els => els.map(el => el.dataset.appId));
const statusOf = async (sel) => page.locator(sel).getAttribute('app-control-status');
const zOf = async (sel) => page.locator(sel).evaluate(el => parseFloat(getComputedStyle(el).zIndex));

await page.goto(URL, { waitUntil: 'networkidle' });

// 1. Initial taskbar state
const initialText = await page.locator('.Taskbar_Container').innerText();
check('placeholder removed', !initialText.includes('Opened app will show here...'), initialText);
check('empty middle shows No open applications', initialText.includes('No open applications'));
check('brand present', initialText.includes("DANNY'S OS"));
check('date/time still present', /\d{2}:\d{2}:\d{2}/.test(initialText) && /\d{2}\/\d{2}\/\d{4}/.test(initialText));
check('start menu closed initially', (await page.locator('.Taskbar_Start_Menu').count()) === 0);
await page.screenshot({ path: testInfo.outputPath('taskbar_initial.png') });

// 2. Start menu opens with three apps in fixed order
await page.click('.Taskbar_Start_Button');
await page.waitForSelector('.Taskbar_Start_Menu');
const menuItems = await page.locator('.Taskbar_Start_Menu_Item').evaluateAll(els => els.map(el => ({ id: el.dataset.appId, text: el.innerText.trim() })));
check('start menu lists Introduction, Contact, Note, ProjectTimeline, ProjectList in order', menuItems.map(i => i.id).join(',') === 'Introduction,Contact,Note,ProjectTimeline,ProjectList', JSON.stringify(menuItems));
check('start menu shows app names', menuItems[0].text === 'Introduction' && menuItems[1].text === 'Contact Me' && menuItems[2].text === 'Note' && menuItems[3].text === 'Project Timeline' && menuItems[4].text === 'Project List', JSON.stringify(menuItems));
const menuIconsOk = await page.locator('.Taskbar_Start_Menu_Item img').evaluateAll(imgs => imgs.length === 5 && imgs.every(img => img.complete && img.naturalWidth > 0));
check('start menu icons rendered', menuIconsOk);
check('start button aria-expanded true', (await page.locator('.Taskbar_Start_Button').getAttribute('aria-expanded')) === 'true');
await page.screenshot({ path: testInfo.outputPath('taskbar_start_menu.png') });

// 3. Close on outside click and Escape
await page.mouse.click(720, 120);
await page.waitForTimeout(100);
check('outside click closes start menu', (await page.locator('.Taskbar_Start_Menu').count()) === 0);
await page.click('.Taskbar_Start_Button');
await page.waitForSelector('.Taskbar_Start_Menu');
await page.keyboard.press('Escape');
await page.waitForTimeout(100);
check('Escape closes start menu', (await page.locator('.Taskbar_Start_Menu').count()) === 0);

// 4. Open Note from Start menu
await page.click('.Taskbar_Start_Button');
await page.click('.Taskbar_Start_Menu_Item[data-app-id="Note"]');
await page.waitForSelector('#Note_App');
await page.waitForTimeout(350);
check('start menu closes after launching app', (await page.locator('.Taskbar_Start_Menu').count()) === 0);
check('Note opens from start menu (status OPEN)', (await statusOf('#Note_App')) === 'OPEN');
check('taskbar shows only Note entry', (await entryIds()).join(',') === 'Note', JSON.stringify(await entryIds()));
check('Note entry is highlighted as focused', (await activeIds()).join(',') === 'Note', JSON.stringify(await activeIds()));
await page.screenshot({ path: testInfo.outputPath('taskbar_note_open.png') });

// Outside click on an app title bar (which stops propagation) still closes Start menu
await page.click('.Taskbar_Start_Button');
await page.waitForSelector('.Taskbar_Start_Menu');
await page.click('#Note_App .Note_Title_Name');
await page.waitForTimeout(100);
check('outside click on app title bar closes start menu', (await page.locator('.Taskbar_Start_Menu').count()) === 0);

// 5. Open Introduction from Start menu; fixed order + focus switches
await page.click('.Taskbar_Start_Button');
await page.click('.Taskbar_Start_Menu_Item[data-app-id="Introduction"]');
await page.waitForSelector('#Introduction_App');
await page.waitForTimeout(350);
check('taskbar lists Note then Introduction (opening order)', (await entryIds()).join(',') === 'Note,Introduction', JSON.stringify(await entryIds()));
check('Introduction highlighted as focused', (await activeIds()).join(',') === 'Introduction', JSON.stringify(await activeIds()));
check('Introduction is above Note in z-index', (await zOf('#Introduction_App')) > (await zOf('#Note_App')), JSON.stringify({ i: await zOf('#Introduction_App'), n: await zOf('#Note_App') }));

// 6. Clicking the visible part of Note's window directly focuses Note
await page.mouse.click(1060, 300);
await page.waitForTimeout(100);
check('clicking Note window directly focuses its entry', (await activeIds()).join(',') === 'Note', JSON.stringify(await activeIds()));
check('Note z-index now above Introduction', (await zOf('#Note_App')) > (await zOf('#Introduction_App')), JSON.stringify({ i: await zOf('#Introduction_App'), n: await zOf('#Note_App') }));

// 7. Click Introduction taskbar entry to focus it
await page.click('.Taskbar_Application_Entry[data-app-id="Introduction"]');
await page.waitForTimeout(100);
check('clicking taskbar entry focuses Introduction', (await activeIds()).join(',') === 'Introduction', JSON.stringify(await activeIds()));
check('Introduction z-index above Note again', (await zOf('#Introduction_App')) > (await zOf('#Note_App')), JSON.stringify({ i: await zOf('#Introduction_App'), n: await zOf('#Note_App') }));

// 8. Minimize keeps entry, clears highlight; taskbar click restores
await page.click('#Introduction_App .action_minimize');
await page.waitForTimeout(250);
check('minimized app stays mounted', (await page.locator('#Introduction_App').count()) === 1);
check('minimized app status is MINIMIZE', (await statusOf('#Introduction_App')) === 'MINIMIZE');
check('minimized app still listed in taskbar in opening order', (await entryIds()).join(',') === 'Note,Introduction', JSON.stringify(await entryIds()));
check('minimizing hands highlight to next topmost open app (Note)', (await activeIds()).join(',') === 'Note', JSON.stringify(await activeIds()));
await page.click('.Taskbar_Application_Entry[data-app-id="Introduction"]');
await page.waitForTimeout(400);
check('taskbar click restores minimized app to OPEN', (await statusOf('#Introduction_App')) === 'OPEN');
check('restored app becomes focused', (await activeIds()).join(',') === 'Introduction', JSON.stringify(await activeIds()));

// 9. Start menu on already-open app focuses it (no duplicate)
await page.click('.Taskbar_Start_Button');
await page.click('.Taskbar_Start_Menu_Item[data-app-id="Note"]');
await page.waitForTimeout(200);
check('start menu click focuses already-open app', (await activeIds()).join(',') === 'Note', JSON.stringify(await activeIds()));
check('opening already-open app does not duplicate', (await page.locator('#Note_App').count()) === 1 && (await page.locator('#Introduction_App').count()) === 1);
check('opening already-open app does not change taskbar order', (await entryIds()).join(',') === 'Note,Introduction', JSON.stringify(await entryIds()));
check('Note raised above Introduction again', (await zOf('#Note_App')) > (await zOf('#Introduction_App')));

// 10. Closing focused app removes entry; closing all shows empty state
await page.click('#Note_App .action_close');
await page.waitForTimeout(500);
check('closed app unmounted', (await page.locator('#Note_App').count()) === 0);
check('closed app removed from taskbar', (await entryIds()).join(',') === 'Introduction', JSON.stringify(await entryIds()));
check('closing focused app hands highlight to remaining open app', (await activeIds()).join(',') === 'Introduction', JSON.stringify(await activeIds()));
await page.click('#Introduction_App .action_close');
await page.waitForTimeout(500);
check('no entries after closing all apps', (await entryIds()).length === 0, JSON.stringify(await entryIds()));
check('no highlight after closing last app', (await activeIds()).length === 0, JSON.stringify(await activeIds()));
check('empty middle text returns', (await page.locator('.Taskbar_Applications_Empty').innerText()) === 'No open applications');
check('start menu still lists all five apps', (await (async () => { await page.click('.Taskbar_Start_Button'); const c = await page.locator('.Taskbar_Start_Menu_Item').count(); await page.keyboard.press('Escape'); return c; })()) === 5);

// 11. Contact opens from Start menu too
await page.click('.Taskbar_Start_Button');
await page.click('.Taskbar_Start_Menu_Item[data-app-id="Contact"]');
await page.waitForSelector('#Contact_App');
await page.waitForTimeout(350);
check('Contact opens from start menu and appears in taskbar', (await entryIds()).join(',') === 'Contact' && (await activeIds()).join(',') === 'Contact', JSON.stringify({ entries: await entryIds(), active: await activeIds() }));

// 12. Opening order + reopening appends to the end
await page.click('.Taskbar_Start_Button');
await page.click('.Taskbar_Start_Menu_Item[data-app-id="Note"]');
await page.waitForSelector('#Note_App');
await page.waitForTimeout(300);
await page.click('.Taskbar_Start_Button');
await page.click('.Taskbar_Start_Menu_Item[data-app-id="Introduction"]');
await page.waitForSelector('#Introduction_App');
await page.waitForTimeout(300);
check('three apps follow opening order Contact, Note, Introduction', (await entryIds()).join(',') === 'Contact,Note,Introduction', JSON.stringify(await entryIds()));
await page.click('.Taskbar_Application_Entry[data-app-id="Contact"]');
await page.waitForTimeout(100);
await page.click('#Contact_App .action_close');
await page.waitForTimeout(500);
check('closing Contact removes only its entry', (await entryIds()).join(',') === 'Note,Introduction', JSON.stringify(await entryIds()));
await page.click('.Taskbar_Start_Button');
await page.click('.Taskbar_Start_Menu_Item[data-app-id="Contact"]');
await page.waitForSelector('#Contact_App');
await page.waitForTimeout(350);
check('reopening Contact appends it to the end (Note, Introduction, Contact)', (await entryIds()).join(',') === 'Note,Introduction,Contact' && (await activeIds()).join(',') === 'Contact', JSON.stringify({ entries: await entryIds(), active: await activeIds() }));

check('no console/page errors', errors.length === 0, JSON.stringify(errors));
await ctx.close();

// 13. Reopening an app during its 300ms close animation keeps it open and appends entry to end
{
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page2 = await ctx2.newPage();
  const errors2 = [];
  page2.on('pageerror', e => errors2.push('pageerror: ' + e.message));
  page2.on('console', m => { if (m.type() === 'error') errors2.push('console: ' + m.text()); });
  const ids2 = async () => page2.locator('.Taskbar_Application_Entry').evaluateAll(els => els.map(el => el.dataset.appId));
  const active2 = async () => page2.locator('.Taskbar_Application_Entry_Active').evaluateAll(els => els.map(el => el.dataset.appId));

  await page2.goto(URL, { waitUntil: 'networkidle' });
  await page2.click('.Taskbar_Start_Button');
  await page2.click('.Taskbar_Start_Menu_Item[data-app-id="Introduction"]');
  await page2.waitForSelector('#Introduction_App');
  await page2.waitForTimeout(300);
  await page2.click('.Taskbar_Start_Button');
  await page2.click('.Taskbar_Start_Menu_Item[data-app-id="Note"]');
  await page2.waitForSelector('#Note_App');
  await page2.waitForTimeout(300);
  check('reopen test setup: entries Introduction,Note', (await ids2()).join(',') === 'Introduction,Note', JSON.stringify(await ids2()));

  await page2.click('.Taskbar_Application_Entry[data-app-id="Introduction"]');
  await page2.waitForTimeout(100);
  await page2.click('#Introduction_App .action_close');
  await page2.waitForTimeout(100);
  check('closing app removes its entry immediately', (await ids2()).join(',') === 'Note', JSON.stringify(await ids2()));
  check('closing app still mounted during close animation', (await page2.locator('#Introduction_App').count()) === 1 && (await page2.locator('#Introduction_App').getAttribute('app-control-status')) === 'CLOSE');

  await page2.click('.Taskbar_Start_Button');
  await page2.click('.Taskbar_Start_Menu_Item[data-app-id="Introduction"]');
  await page2.waitForTimeout(600);
  check('reopening during close animation cancels unmount and stays OPEN', (await page2.locator('#Introduction_App').count()) === 1 && (await page2.locator('#Introduction_App').getAttribute('app-control-status')) === 'OPEN');
  check('reopened app entry appended to end (Note,Introduction) and focused', (await ids2()).join(',') === 'Note,Introduction' && (await active2()).join(',') === 'Introduction', JSON.stringify({ entries: await ids2(), active: await active2() }));
  check('no console/page errors in reopen scenario', errors2.length === 0, JSON.stringify(errors2));
  await ctx2.close();
}

expect(failures, `${failures} check(s) failed`).toBe(0);
});

