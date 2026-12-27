import { test, expect } from "@playwright/test";

test("style: tokens, neutral scrollbars, hover/focus states and icon clearance", async ({ browser }, testInfo) => {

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
await page.goto(URL, { waitUntil: 'networkidle' });

// Resolve every expected color from the page's own CSS custom properties.
const T = await page.evaluate(() => {
  const probe = (prop, value) => {
    const el = document.createElement('div');
    el.style[prop] = value;
    document.body.appendChild(el);
    const out = getComputedStyle(el)[prop];
    el.remove();
    return out;
  };
  const color = (name) => probe('color', `var(${name})`);
  const scrollbarThumb = color('--application-scrollbar-thumb-color');
  return {
    accent: color('--application-accent-color'),
    hoverBg: color('--application-control-hover-bg'),
    hoverBorder: color('--application-control-hover-border'),
    focusRing: color('--application-focus-ring-color'),
    link: color('--application-link-color'),
    linkHover: color('--application-link-hover-color'),
    blue4: color('--color-blue-4'),
    blue5: color('--color-blue-5'),
    blue7: color('--color-blue-7'),
    blue8: color('--color-blue-8'),
    blue9: color('--color-blue-9'),
    yellow5: color('--color-yellow-5'),
    green5: color('--color-green-5'),
    red5: color('--color-red-5'),
    scrollbarThumb,
    scrollbar: probe('scrollbarColor', 'var(--application-scrollbar-thumb-color) transparent'),
    expectedScrollbar: `${scrollbarThumb} rgba(0, 0, 0, 0)`,
    emailTint: probe('backgroundColor', 'color-mix(in srgb, var(--application-accent-color) 16%, transparent)'),
    tabActiveTint: probe('backgroundColor', 'color-mix(in srgb, var(--application-accent-color) 25%, transparent)'),
    taskbarActiveTint: probe('backgroundColor', 'color-mix(in srgb, var(--taskbar-accent-color) 25%, transparent)'),
    taskbarMenuTint: probe('backgroundColor', 'color-mix(in srgb, var(--taskbar-accent-color) 22%, transparent)'),
    noteActiveTint: probe('backgroundColor', 'color-mix(in srgb, var(--color-green-5) 16%, transparent)'),
  };
});
check('semantic interaction tokens resolve from the palette ramps',
  T.accent === T.blue5 && T.hoverBg === T.blue4 && T.hoverBorder === T.blue7 && T.focusRing === T.blue7 && T.link === T.blue8 && T.linkHover === T.blue9,
  JSON.stringify(T));
check('neutral scrollbar token resolves to a white-alpha thumb, not a frame color',
  T.scrollbar === T.expectedScrollbar && T.scrollbar !== T.blue5 && T.scrollbar !== T.yellow5 && T.scrollbar !== T.green5,
  JSON.stringify({ scrollbar: T.scrollbar, expected: T.expectedScrollbar }));

async function openFromStart(appId) {
  await page.click('.Taskbar_Start_Button');
  await page.click(`.Taskbar_Start_Menu_Item[data-app-id="${appId}"]`);
  await page.waitForSelector(`#${appId}_App`);
  await page.waitForTimeout(250);
}

// 1. Desktop icon hover outline keeps its distance from the label text and uses OS label type
const ICONS = ['Introduction_Executable', 'Contact_Executable', 'Note_Executable', 'ProjectTimeline_Executable', 'ProjectList_Executable'];
const labelFonts = await page.evaluate(() => [...document.querySelectorAll('.Global_Executable_Setting p')].map(p => getComputedStyle(p).fontFamily));
check('desktop icon labels use the Consolas stack', labelFonts.every(f => f.includes('Consolas')), JSON.stringify(labelFonts));
for (const id of ICONS) {
  await page.hover(`#${id}`);
  await page.waitForTimeout(180);
  const metrics = await page.evaluate((iconId) => {
    const el = document.getElementById(iconId);
    const p = el.querySelector('p');
    const range = document.createRange();
    range.selectNodeContents(p);
    const box = el.getBoundingClientRect();
    const text = range.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      outline: cs.outline,
      width: box.width,
      height: box.height,
      left: text.left - box.left,
      right: box.right - text.right,
      bottom: box.bottom - text.bottom,
      top: text.top - box.top,
    };
  }, id);
  check(`${id} hover outline is blue-5 1px`, metrics.outline === `1px solid ${T.blue5}`, metrics.outline);
  check(`${id} hover outline clears label text on all sides`,
    Math.min(metrics.left, metrics.right, metrics.bottom, metrics.top) >= 8,
    JSON.stringify(metrics));
  check(`${id} icon box is at least 100px`, metrics.width >= 100 && metrics.height >= 100, JSON.stringify(metrics));
}
await page.screenshot({ path: testInfo.outputPath('icon_hover_project_timeline.png'), clip: { x: 10, y: 388, width: 140, height: 128 } });

// 2. Introduction: neutral scrollbar and visible link hover with shared tokens
await page.reload({ waitUntil: 'networkidle' });
await openFromStart('Introduction');
const introInfo = await page.evaluate(() => {
  const app = document.querySelector('#Introduction_App');
  const display = app.querySelector('[class$="_Display"]');
  const link = document.querySelector('.Introduction_Display .wrapper_links a');
  return {
    displayColor: getComputedStyle(display).scrollbarColor,
    displayWidth: getComputedStyle(display).scrollbarWidth,
    linkColor: getComputedStyle(link).color,
    linkBorder: getComputedStyle(link).borderColor,
  };
});
check('Introduction window scrollbar is neutral thin, not a frame color',
  introInfo.displayColor === T.scrollbar && introInfo.displayWidth === 'thin',
  JSON.stringify(introInfo));
check('Introduction link default border/color use shared tokens',
  introInfo.linkColor === T.link && introInfo.linkBorder === T.accent,
  JSON.stringify(introInfo));
const introLink = page.locator('.Introduction_Display .wrapper_links a');
await introLink.scrollIntoViewIfNeeded();
await introLink.hover();
await page.waitForTimeout(220);
const linkHover = await page.evaluate(() => {
  const a = document.querySelector('.Introduction_Display .wrapper_links a');
  const cs = getComputedStyle(a);
  return { color: cs.color, background: cs.backgroundColor, border: cs.borderColor, scale: cs.scale };
});
check('Introduction link hover stays legible and no longer scales/clips',
  linkHover.color === 'rgb(255, 255, 255)' && linkHover.background === T.hoverBg && linkHover.border === T.hoverBorder && linkHover.scale === 'none',
  JSON.stringify(linkHover));

// 3. Contact: fits window, consistent heading/links, hover never shifts layout
await page.reload({ waitUntil: 'networkidle' });
await openFromStart('Contact');
const contactBase = await page.evaluate(() => {
  const display = document.querySelector('.Contact_Display');
  const heading = document.querySelector('.Contact_Display h2');
  const email = document.querySelector('.Contact_Display .wrapperIcon a');
  const row = document.querySelector('.Contact_Display .wrapperIcon');
  const button = document.querySelector('.Contact_Display .wrapperLinks .button');
  const rect = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, height: r.height }; };
  return {
    overflow: display.scrollHeight - display.clientHeight,
    headingFont: getComputedStyle(heading).fontFamily,
    emailColor: getComputedStyle(email).color,
    rowBorder: getComputedStyle(row).borderColor,
    buttonDeco: getComputedStyle(button).textDecorationLine,
    buttonBg: getComputedStyle(button).backgroundColor,
    buttonBorder: getComputedStyle(button).borderColor,
    buttonRect: rect(button),
    rowRect: rect(row),
  };
});
check('Contact content fits its window without scrolling', contactBase.overflow <= 0, JSON.stringify({ overflow: contactBase.overflow }));
check('Contact heading uses Stretch Pro like other app headings', contactBase.headingFont.includes('Stretch Pro'), contactBase.headingFont);
check('Contact button links are not underlined', contactBase.buttonDeco === 'none', contactBase.buttonDeco);
check('Contact button default uses accent fill/border', contactBase.buttonBg === T.accent && contactBase.buttonBorder === T.accent, JSON.stringify(contactBase));
check('Contact email link uses shared link color', contactBase.emailColor === T.link, contactBase.emailColor);

await page.locator('.Contact_Display .wrapperIcon a').hover();
await page.waitForTimeout(220);
const emailHover = await page.evaluate(() => {
  const row = document.querySelector('.Contact_Display .wrapperIcon');
  const link = row.querySelector('a');
  const button = document.querySelector('.Contact_Display .wrapperLinks .button');
  const rr = row.getBoundingClientRect();
  const br = button.getBoundingClientRect();
  const cs = getComputedStyle(row);
  return { rowTop: rr.top, rowHeight: rr.height, buttonTop: br.top, border: cs.borderColor, borderWidth: cs.borderTopWidth, background: cs.backgroundColor, linkColor: getComputedStyle(link).color };
});
check('Contact email hover uses blue-7 border without moving buttons',
  emailHover.border === T.hoverBorder && emailHover.borderWidth === '2px' &&
  Math.abs(emailHover.buttonTop - contactBase.buttonRect.top) < 0.5 &&
  Math.abs(emailHover.rowHeight - contactBase.rowRect.height) < 0.5,
  JSON.stringify({ emailHover, before: contactBase.rowRect }));
check('Contact email hover tint and link color use shared tokens',
  emailHover.background === T.emailTint && emailHover.linkColor === T.linkHover,
  JSON.stringify(emailHover));
await page.screenshot({ path: testInfo.outputPath('contact_email_hover.png'), clip: await page.locator('#Contact_App').boundingBox() });

await page.locator('.Contact_Display .wrapperLinks .button').first().hover();
await page.waitForTimeout(220);
const buttonHover = await page.evaluate(() => {
  const button = document.querySelector('.Contact_Display .wrapperLinks .button');
  const r = button.getBoundingClientRect();
  const cs = getComputedStyle(button);
  return { top: r.top, height: r.height, background: cs.backgroundColor, border: cs.borderColor, outlineStyle: cs.outlineStyle, color: cs.color };
});
check('Contact button hover uses blue-4 fill + blue-7 border with no outline jump',
  buttonHover.background === T.hoverBg && buttonHover.border === T.hoverBorder && buttonHover.outlineStyle === 'none' && buttonHover.color === 'rgb(255, 255, 255)' &&
  Math.abs(buttonHover.top - contactBase.buttonRect.top) < 0.5 &&
  Math.abs(buttonHover.height - contactBase.buttonRect.height) < 0.5,
  JSON.stringify({ buttonHover, before: contactBase.buttonRect }));
await ctx.close();

// 4. Note: shared scrollbars, focusable panes, focus ring tokens, active row tint
{
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page2 = await ctx2.newPage();
  await page2.goto(URL, { waitUntil: 'networkidle' });
  await page2.click('.Taskbar_Start_Button');
  await page2.click('.Taskbar_Start_Menu_Item[data-app-id="Note"]');
  await page2.waitForSelector('#Note_App');
  await page2.waitForSelector('.Note_List');
  await page2.waitForSelector('.Note_Read');
  const noteInfo = await page2.evaluate(() => {
    const bar = (el) => { const cs = getComputedStyle(el); return { color: cs.scrollbarColor, width: cs.scrollbarWidth }; };
    const list = document.querySelector('.Note_List');
    const read = document.querySelector('.Note_Read');
    const pre = document.createElement('pre');
    pre.textContent = 'probe';
    read.appendChild(pre);
    const preBar = bar(pre);
    pre.remove();
    const active = document.querySelector('.Note_List_Item_Active');
    const activeCs = getComputedStyle(active);
    return {
      list: bar(list), read: bar(read), pre: preBar,
      listTab: list.tabIndex, readTab: read.tabIndex,
      activeBorder: activeCs.borderColor, activeBg: activeCs.backgroundColor,
    };
  });
  check('Note panes use neutral thin scrollbars', noteInfo.list.color === T.scrollbar && noteInfo.list.width === 'thin' && noteInfo.read.color === T.scrollbar && noteInfo.read.width === 'thin', JSON.stringify(noteInfo));
  check('Note code blocks use thin neutral scrollbars', noteInfo.pre.width === 'thin' && noteInfo.pre.color === T.scrollbar, JSON.stringify(noteInfo.pre));
  check('Note panes are keyboard focusable', noteInfo.listTab === 0 && noteInfo.readTab === 0, JSON.stringify({ listTab: noteInfo.listTab, readTab: noteInfo.readTab }));
  check('Note active row uses green-5 border + token tint', noteInfo.activeBorder === T.green5 && noteInfo.activeBg === T.noteActiveTint, JSON.stringify({ border: noteInfo.activeBorder, bg: noteInfo.activeBg }));

  await page2.click('.Note_Content_Toolbar .Note_Button');
  await page2.waitForSelector('.Note_Content_Input');
  const textareaBar = await page2.evaluate(() => {
    const cs = getComputedStyle(document.querySelector('.Note_Content_Input'));
    return { width: cs.scrollbarWidth, color: cs.scrollbarColor };
  });
  check('Note edit textarea uses thin neutral scrollbar', textareaBar.width === 'thin' && textareaBar.color === T.scrollbar, JSON.stringify(textareaBar));
  await page2.click('.Note_Content_Toolbar .Note_Button');
  await page2.waitForSelector('.Note_Read');

  await page2.keyboard.press('Tab');
  const focusInfo = await page2.evaluate(() => {
    const probeFocus = (selector) => {
      const el = document.querySelector(selector);
      el.focus();
      const cs = getComputedStyle(el);
      return {
        matches: el.matches(':focus-visible'),
        width: cs.outlineWidth,
        style: cs.outlineStyle,
        color: cs.outlineColor,
        offset: cs.outlineOffset,
      };
    };
    return {
      list: probeFocus('.Note_List'),
      read: probeFocus('.Note_Read'),
      button: probeFocus('.Note_Content_Toolbar .Note_Button'),
    };
  });
  for (const name of ['list', 'read']) {
    const f = focusInfo[name];
    check(`Note ${name} pane focus ring is 2px focus-ring token inset`,
      f.matches && f.width === '2px' && f.style === 'solid' && f.color === T.focusRing && f.offset === '-2px',
      JSON.stringify(f));
  }
  check('Note button focus ring is 2px focus-ring token',
    focusInfo.button.matches && focusInfo.button.width === '2px' && focusInfo.button.style === 'solid' && focusInfo.button.color === T.focusRing && focusInfo.button.offset === '2px',
    JSON.stringify(focusInfo.button));
  await ctx2.close();
}

// 5. Project Timeline: scrollbars, link hover, focusable pane rings
{
  const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page3 = await ctx3.newPage();
  await page3.goto(URL, { waitUntil: 'networkidle' });
  await page3.click('.Taskbar_Start_Button');
  await page3.click('.Taskbar_Start_Menu_Item[data-app-id="ProjectTimeline"]');
  await page3.waitForSelector('#ProjectTimeline_App');
  await page3.waitForSelector('.ProjectTimeline_Roadmap_Body');
  await page3.waitForSelector('.ProjectTimeline_Commits_Body');
  await page3.waitForSelector('.ProjectTimeline_Commit_Sha');
  const timelineBars = await page3.evaluate(() => ['.ProjectTimeline_Roadmap_Body', '.ProjectTimeline_Commits_Body'].map((sel) => {
    const cs = getComputedStyle(document.querySelector(sel));
    return { sel, color: cs.scrollbarColor, width: cs.scrollbarWidth, tabIndex: document.querySelector(sel).tabIndex };
  }));
  check('Project Timeline panes use neutral thin scrollbars', timelineBars.every((b) => b.color === T.scrollbar && b.width === 'thin' && b.tabIndex === 0), JSON.stringify(timelineBars));

  const sha = page3.locator('.ProjectTimeline_Commit_Sha').first();
  const shaDefault = await sha.evaluate((el) => ({ color: getComputedStyle(el).color, deco: getComputedStyle(el).textDecorationLine }));
  check('Timeline SHA links inherit shared link color', shaDefault.color === T.link && shaDefault.deco === 'underline', JSON.stringify(shaDefault));
  await sha.hover();
  await page3.waitForTimeout(100);
  const shaHover = await sha.evaluate((el) => getComputedStyle(el).color);
  check('Timeline SHA links hover to shared link hover color', shaHover === T.linkHover, shaHover);

  await page3.keyboard.press('Tab');
  const paneFocus = await page3.evaluate(() => {
    const road = document.querySelector('.ProjectTimeline_Roadmap_Body');
    const commits = document.querySelector('.ProjectTimeline_Commits_Body');
    const read = (el) => { el.focus(); const cs = getComputedStyle(el); return { matches: el.matches(':focus-visible'), width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset }; };
    return { road: read(road), commits: read(commits) };
  });
  for (const name of ['road', 'commits']) {
    const f = paneFocus[name];
    check(`Timeline ${name} pane focus ring is 2px focus-ring token inset`,
      f.matches && f.width === '2px' && f.style === 'solid' && f.color === T.focusRing && f.offset === '-2px',
      JSON.stringify(f));
  }
  await ctx3.close();
}

// 5b. Project List: neutral scroll region, focus ring, accessible tabs
{
  const ctxList = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageList = await ctxList.newPage();
  await pageList.goto(URL, { waitUntil: 'networkidle' });
  await pageList.click('.Taskbar_Start_Button');
  await pageList.click('.Taskbar_Start_Menu_Item[data-app-id="ProjectList"]');
  await pageList.waitForSelector('#ProjectList_App');
  await pageList.waitForSelector('.ProjectList_Scroll');
  await pageList.waitForSelector('.ProjectList_Project_Card');
  const listInfo = await pageList.evaluate(() => {
    const scroll = document.querySelector('.ProjectList_Scroll');
    const cs = getComputedStyle(scroll);
    const activeTab = document.querySelector('#ProjectList_Tab_Projects');
    const tabCs = getComputedStyle(activeTab);
    const link = document.querySelector('.ProjectList_Link');
    return {
      scrollColor: cs.scrollbarColor,
      scrollWidth: cs.scrollbarWidth,
      scrollTab: scroll.tabIndex,
      activeTabBorder: tabCs.borderColor,
      activeTabBg: tabCs.backgroundColor,
      linkColor: getComputedStyle(link).color,
      linkDeco: getComputedStyle(link).textDecorationLine,
    };
  });
  check('Project List scroll region uses neutral thin scrollbar and is focusable', listInfo.scrollColor === T.scrollbar && listInfo.scrollWidth === 'thin' && listInfo.scrollTab === 0, JSON.stringify(listInfo));
  check('Project List active tab uses yellow-5 border and accent tint', listInfo.activeTabBorder === T.yellow5 && listInfo.activeTabBg === T.tabActiveTint, JSON.stringify({ border: listInfo.activeTabBorder, bg: listInfo.activeTabBg }));
  check('Project List links inherit shared link color', listInfo.linkColor === T.link && listInfo.linkDeco === 'none', JSON.stringify({ color: listInfo.linkColor, deco: listInfo.linkDeco }));
  await pageList.keyboard.press('Tab');
  const listFocus = await pageList.evaluate(() => {
    const read = (el) => { el.focus(); const cs = getComputedStyle(el); return { matches: el.matches(':focus-visible'), width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset }; };
    return {
      scroll: read(document.querySelector('.ProjectList_Scroll')),
      tab: read(document.querySelector('#ProjectList_Tab_Projects')),
    };
  });
  for (const name of ['scroll', 'tab']) {
    const f = listFocus[name];
    check(`Project List ${name} focus ring is 2px focus-ring token`,
      f.matches && f.width === '2px' && f.style === 'solid' && f.color === T.focusRing && (name === 'scroll' ? f.offset === '-2px' : f.offset === '2px'),
      JSON.stringify(f));
  }
  await ctxList.close();
}

// 6. Taskbar: keyboard focus rings and token-derived tints
{
  const ctx4 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page4 = await ctx4.newPage();
  await page4.goto(URL, { waitUntil: 'networkidle' });
  await page4.keyboard.press('Tab');
  const startFocus = await page4.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return { cls: el.className, matches: el.matches(':focus-visible'), width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset };
  });
  check('Taskbar Start button focus ring is 2px yellow-5 inset',
    String(startFocus.cls).includes('Taskbar_Start_Button') && startFocus.matches && startFocus.width === '2px' && startFocus.style === 'solid' && startFocus.color === T.yellow5 && startFocus.offset === '-2px',
    JSON.stringify(startFocus));

  await page4.keyboard.press('Enter');
  await page4.waitForSelector('.Taskbar_Start_Menu');
  await page4.keyboard.press('Tab');
  await page4.waitForTimeout(180);
  const menuFocus = await page4.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return { cls: el.className, matches: el.matches(':focus-visible'), width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset, bg: cs.backgroundColor, border: cs.borderColor };
  });
  check('Start menu item focus ring is 2px yellow-5 inset with token tint',
    String(menuFocus.cls).includes('Taskbar_Start_Menu_Item') && menuFocus.matches && menuFocus.width === '2px' && menuFocus.style === 'solid' && menuFocus.color === T.yellow5 && menuFocus.offset === '-2px' && menuFocus.bg === T.taskbarMenuTint && menuFocus.border === T.yellow5,
    JSON.stringify(menuFocus));
  await page4.keyboard.press('Escape');

  await page4.click('.Taskbar_Start_Button');
  await page4.click('.Taskbar_Start_Menu_Item[data-app-id="Note"]');
  await page4.waitForSelector('.Note_Read');
  await page4.waitForTimeout(250);
  const activeEntry = await page4.evaluate(() => {
    const el = document.querySelector('.Taskbar_Application_Entry_Active');
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, border: cs.borderColor };
  });
  check('Taskbar active entry uses yellow-5 border + token tint',
    activeEntry.bg === T.taskbarActiveTint && activeEntry.border === T.yellow5,
    JSON.stringify(activeEntry));
  await page4.keyboard.press('Tab');
  const entryFocus = await page4.evaluate(() => {
    const el = document.querySelector('.Taskbar_Application_Entry');
    el.focus();
    const cs = getComputedStyle(el);
    return { matches: el.matches(':focus-visible'), width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset };
  });
  check('Taskbar app entry focus ring is 2px yellow-5 inset',
    entryFocus.matches && entryFocus.width === '2px' && entryFocus.style === 'solid' && entryFocus.color === T.yellow5 && entryFocus.offset === '-2px',
    JSON.stringify(entryFocus));
  check('no console/page errors', errors.length === 0, JSON.stringify(errors));
  await ctx4.close();
}

expect(failures, `${failures} check(s) failed`).toBe(0);
});
