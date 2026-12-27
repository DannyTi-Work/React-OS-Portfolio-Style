import { test, expect } from "@playwright/test";
import {
    PUBLIC_REPOS_API_URL,
    getLanguagesApiUrl,
} from "../src/application/ProjectList/projectListData.js";

const APP_URL = process.env.APP_URL || "http://127.0.0.1:4173/";

function createChecker() {
    let failures = 0;
    const check = (name, condition, extra = "") => {
        console.log(`${condition ? "PASS" : "FAIL"}: ${name}${condition ? "" : " :: " + extra}`);
        if (!condition) failures += 1;
    };
    return { check, assertDone: () => expect(failures, `${failures} check(s) failed`).toBe(0) };
}

function makeRepo(overrides = {}) {
    return {
        name: "example-project",
        description: "Example description",
        html_url: "https://github.com/DannyTi-Work/example-project",
        homepage: "",
        language: "JavaScript",
        stargazers_count: 0,
        topics: [],
        private: false,
        fork: false,
        pushed_at: "2026-12-20T12:00:00Z",
        updated_at: "2026-12-20T12:00:00Z",
        ...overrides,
    };
}

test("project list: snapshot fallback renders projects and skills tabs", async ({ browser }, testInfo) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
        const locationUrl = message.location()?.url ?? "";
        const isExpectedReposFailure = message.type() === "error"
            && locationUrl === PUBLIC_REPOS_API_URL
            && message.text().includes("Failed to load resource");
        if (message.type() === "error" && !isExpectedReposFailure) {
            errors.push(`console: ${message.text()} (${locationUrl || "no-url"})`);
        }
    });
    const { check, assertDone } = createChecker();

    await page.route(PUBLIC_REPOS_API_URL, (route) => route.fulfill({
        status: 503,
        contentType: "application/json",
        body: "{\"message\":\"unavailable\"}",
    }));

    await page.goto(APP_URL, { waitUntil: "networkidle" });
    await page.dblclick("#ProjectList_Executable");
    await page.waitForSelector("#ProjectList_App");
    await page.waitForSelector("[data-source='snapshot']");
    await page.waitForSelector(".ProjectList_Project_Card");

    check("window title is Project List", (await page.locator("#ProjectList_App .ProjectList_Title_Name").innerText()).includes("[ Project List ]"));
    check("source indicator shows snapshot", (await page.locator(".ProjectList_Source").innerText()).trim() === "[ snapshot ]");
    check("Start menu lists Project List in order", (await (async () => {
        await page.click(".Taskbar_Start_Button");
        await page.waitForSelector(".Taskbar_Start_Menu");
        const ids = await page.locator(".Taskbar_Start_Menu_Item").evaluateAll((els) => els.map((el) => el.dataset.appId));
        await page.keyboard.press("Escape");
        return ids.join(",");
    })()) === "Introduction,Contact,Note,ProjectTimeline,ProjectList");
    check("taskbar shows ProjectList entry active", (await page.locator(".Taskbar_Application_Entry[data-app-id='ProjectList']").count()) === 1 && (await page.locator(".Taskbar_Application_Entry_Active[data-app-id='ProjectList']").count()) === 1);

    const cards = page.locator(".ProjectList_Project_Card");
    check("snapshot shows both GitHub projects", (await cards.count()) === 2, String(await cards.count()));
    check("projects are ordered newest updated first", (await cards.evaluateAll((els) => els.map((el) => el.dataset.project))).join(",") === "React-OS-Portfolio-Style,webserver-archi-automation");
    const portfolio = page.locator(".ProjectList_Project_Card[data-project='React-OS-Portfolio-Style']");
    const webserver = page.locator(".ProjectList_Project_Card[data-project='webserver-archi-automation']");
    check("portfolio card has description, private badge, both links", (await portfolio.locator(".ProjectList_Project_Description").innerText()).length > 0 && (await portfolio.locator(".ProjectList_Badge[data-kind='private']").count()) === 1 && (await portfolio.locator(".ProjectList_Link[data-link='github']").count()) === 1 && (await portfolio.locator(".ProjectList_Link[data-link='homepage']").count()) === 1);
    check("public project card has no private badge or homepage when empty", (await webserver.locator(".ProjectList_Badge").count()) === 0 && (await webserver.locator(".ProjectList_Link[data-link='homepage']").count()) === 0);
    check("portfolio GitHub link opens in new tab safely", (await portfolio.locator(".ProjectList_Link[data-link='github']").getAttribute("href")) === "https://github.com/DannyTi-Work/React-OS-Portfolio-Style" && (await portfolio.locator(".ProjectList_Link[data-link='github']").getAttribute("target")) === "_blank" && (await portfolio.locator(".ProjectList_Link[data-link='github']").getAttribute("rel")) === "noreferrer");
    check("portfolio homepage link points to live site", (await portfolio.locator(".ProjectList_Link[data-link='homepage']").getAttribute("href")) === "https://react-os-portfolio-style.vercel.app");
    const portfolioLanguages = await portfolio.locator(".ProjectList_Language_Item").evaluateAll((els) => els.map((el) => el.dataset.language));
    check("portfolio shows all three language chips", portfolioLanguages.join(",") === "JavaScript,CSS,HTML", JSON.stringify(portfolioLanguages));
    const webserverLanguages = await webserver.locator(".ProjectList_Language_Item").evaluateAll((els) => els.map((el) => el.dataset.language));
    check("webserver shows four language chips", webserverLanguages.join(",") === "Shell,PHP,Smarty,Go Template", JSON.stringify(webserverLanguages));
    const meta = await portfolio.locator(".ProjectList_Project_Meta").innerText();
    check("card shows stars and updated date", meta.includes("Stars") && meta.includes("Updated") && /\d{2}\/\d{2}\/\d{4}/.test(meta), meta);

    const projectsScroll = page.locator("#ProjectList_Panel_Projects .ProjectList_Scroll");
    const scrollInfo = await projectsScroll.evaluate((el) => {
        const cs = getComputedStyle(el);
        return {
            tabIndex: el.tabIndex,
            role: el.getAttribute("role"),
            label: el.getAttribute("aria-label"),
            overflowY: cs.overflowY,
            scrollbarWidth: cs.scrollbarWidth,
            scrollbarColor: cs.scrollbarColor,
        };
    });
    check("project scroll region is labelled, keyboard-focusable, thin-scrollable", scrollInfo.tabIndex === 0 && scrollInfo.role === "region" && scrollInfo.label === "GitHub projects" && scrollInfo.overflowY === "auto" && scrollInfo.scrollbarWidth === "thin" && scrollInfo.scrollbarColor !== "auto", JSON.stringify(scrollInfo));
    await projectsScroll.focus();
    check("project scroll region receives keyboard focus", await projectsScroll.evaluate((el) => document.activeElement === el));

    const tabPanels = await page.locator(".ProjectList_Tab").evaluateAll((tabs) => tabs.map((tab) => ({
        tabId: tab.id,
        controls: tab.getAttribute("aria-controls"),
        panelExists: Boolean(document.getElementById(tab.getAttribute("aria-controls") || "")),
    })));
    check("both tabs aria-controls reference mounted panels", tabPanels.length === 2 && tabPanels.every((tab) => tab.panelExists), JSON.stringify(tabPanels));
    check("tabs expose selected Projects state", (await page.locator("#ProjectList_Tab_Projects").getAttribute("aria-selected")) === "true" && (await page.locator("#ProjectList_Tab_Skills").getAttribute("aria-selected")) === "false" && await page.locator("#ProjectList_Panel_Projects").isVisible() && !(await page.locator("#ProjectList_Panel_Skills").isVisible()));
    await page.click("#ProjectList_Tab_Skills");
    await page.waitForSelector("#ProjectList_Panel_Skills .ProjectList_Skill_Item");
    check("Skills tab activates and shows skills panel", (await page.locator("#ProjectList_Tab_Skills").getAttribute("aria-selected")) === "true" && await page.locator("#ProjectList_Panel_Skills").isVisible() && !(await page.locator("#ProjectList_Panel_Projects").isVisible()));
    const skillNames = await page.locator(".ProjectList_Skill_Item").evaluateAll((els) => els.map((el) => el.dataset.skill));
    check("skills aggregate all seven languages sorted by size", skillNames.join(",") === "JavaScript,Shell,PHP,CSS,Smarty,HTML,Go Template", JSON.stringify(skillNames));
    const jsSkill = page.locator(".ProjectList_Skill_Item[data-skill='JavaScript']");
    check("skill row shows project count, share, bar, and source project", (await jsSkill.locator(".ProjectList_Skill_Stat").innerText()).includes("1 project") && (await jsSkill.locator(".ProjectList_Skill_Stat").innerText()).includes("%") && (await jsSkill.locator(".ProjectList_Skill_Bar_Fill").evaluate((el) => el.getBoundingClientRect().width > 0)) && (await jsSkill.locator(".ProjectList_Skill_Projects").innerText()).includes("React-OS-Portfolio-Style"));
    await page.screenshot({ path: testInfo.outputPath("project_list_skills.png") });

    await page.locator("#ProjectList_Tab_Projects").focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("#ProjectList_Tab_Skills")?.getAttribute("aria-selected") === "true");
    check("ArrowRight moves to Skills tab and focuses it", await page.locator("#ProjectList_Tab_Skills").evaluate((el) => document.activeElement === el));
    await page.keyboard.press("ArrowLeft");
    await page.waitForSelector("#ProjectList_Panel_Projects");
    check("ArrowLeft returns to Projects tab", (await page.locator("#ProjectList_Tab_Projects").getAttribute("aria-selected")) === "true" && await page.locator("#ProjectList_Tab_Projects").evaluate((el) => document.activeElement === el));

    const bounds = await page.evaluate(() => {
        const win = document.querySelector("#ProjectList_App").getBoundingClientRect();
        const taskbar = document.querySelector(".Taskbar_Container").getBoundingClientRect();
        return { bottom: win.bottom, top: win.top, left: win.left, right: win.right, taskbarTop: taskbar.top, height: win.height, vw: window.innerWidth };
    });
    check("window fits above Taskbar at 1366x768", bounds.bottom <= bounds.taskbarTop + 1 && bounds.top >= 0 && bounds.left >= 0 && bounds.right <= bounds.vw + 1 && bounds.height > 300, JSON.stringify(bounds));
    await page.screenshot({ path: testInfo.outputPath("project_list_snapshot.png") });

    await page.click(".Taskbar_Start_Button");
    await page.waitForSelector(".Taskbar_Start_Menu");
    await page.click(".Taskbar_Start_Menu_Item[data-app-id='Introduction']");
    await page.waitForSelector("#Introduction_App");
    await page.waitForTimeout(300);
    check("opening another app moves taskbar focus away", (await page.locator(".Taskbar_Application_Entry_Active").getAttribute("data-app-id")) === "Introduction");
    await page.click(".Taskbar_Application_Entry[data-app-id='ProjectList']");
    await page.waitForTimeout(100);
    check("clicking ProjectList taskbar entry restores focus", (await page.locator(".Taskbar_Application_Entry_Active").getAttribute("data-app-id")) === "ProjectList");

    check("no unexpected console/page errors (snapshot)", errors.length === 0, JSON.stringify(errors));
    await ctx.close();
    assertDone();
});

test("project list: mocked live GitHub data loads, merges private snapshot entry, and refreshes", async ({ browser }, testInfo) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => { if (message.type() === "error") errors.push(`console: ${message.text()}`); });
    const { check, assertDone } = createChecker();

    let releaseLiveData;
    const liveDataGate = new Promise((resolve) => {
        releaseLiveData = resolve;
    });
    const repoRequests = [];
    const languageRequests = [];
    let callCount = 0;

    const publicWebserver = makeRepo({
        name: "webserver-archi-automation",
        description: "Live webserver description",
        html_url: "https://github.com/DannyTi-Work/webserver-archi-automation",
        language: "Shell",
        stargazers_count: 7,
        topics: ["automation", "shell"],
        pushed_at: "2026-12-20T12:00:00Z",
    });
    const publicPortfolio = makeRepo({
        name: "React-OS-Portfolio-Style",
        description: "Live portfolio description",
        html_url: "https://github.com/DannyTi-Work/React-OS-Portfolio-Style",
        homepage: "https://react-os-portfolio-style.vercel.app",
        language: "JavaScript",
        stargazers_count: 12,
        topics: ["react", "portfolio"],
        pushed_at: "2026-12-27T08:00:00Z",
    });

    await page.route(PUBLIC_REPOS_API_URL, async (route) => {
        repoRequests.push(route.request().url());
        callCount += 1;
        if (callCount === 1) {
            await liveDataGate;
            return route.fulfill({
                status: 200,
                contentType: "application/json",
                headers: { "access-control-allow-origin": "*" },
                body: JSON.stringify([publicWebserver]),
            });
        }
        return route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: { "access-control-allow-origin": "*" },
            body: JSON.stringify([publicPortfolio, publicWebserver]),
        });
    });

    await page.route(getLanguagesApiUrl("webserver-archi-automation"), (route) => {
        languageRequests.push(route.request().url());
        return route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: { "access-control-allow-origin": "*" },
            body: JSON.stringify({ Shell: 1500, PHP: 500 }),
        });
    });
    await page.route(getLanguagesApiUrl("React-OS-Portfolio-Style"), (route) => {
        languageRequests.push(route.request().url());
        return route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: { "access-control-allow-origin": "*" },
            body: JSON.stringify({ JavaScript: 900, CSS: 100 }),
        });
    });

    await page.goto(APP_URL, { waitUntil: "networkidle" });
    await page.click(".Taskbar_Start_Button");
    await page.click(".Taskbar_Start_Menu_Item[data-app-id='ProjectList']");
    await page.waitForSelector("#ProjectList_App");
    await page.waitForSelector("#ProjectList_Panel_Projects .ProjectList_Status");
    check("initial live load shows loading state with no false source marker", (await page.locator(".ProjectList_Source").count()) === 0 && (await page.locator("#ProjectList_Panel_Projects .ProjectList_Scroll").innerText()).includes("Loading projects..."));
    await page.screenshot({ path: testInfo.outputPath("project_list_loading.png") });
    releaseLiveData();
    await page.waitForSelector("[data-source='live']");
    await page.waitForSelector(".ProjectList_Project_Card");

    check("source indicator shows live", (await page.locator(".ProjectList_Source").innerText()).trim() === "[ live ]");
    check("live load calls repos endpoint and webserver languages only", repoRequests.length === 1 && repoRequests[0] === PUBLIC_REPOS_API_URL && languageRequests.length === 1 && languageRequests[0] === getLanguagesApiUrl("webserver-archi-automation"), JSON.stringify({ repoRequests, languageRequests }));
    const cardsAfterFirst = page.locator(".ProjectList_Project_Card");
    check("live response with one public repo merges private snapshot portfolio (2 cards)", (await cardsAfterFirst.count()) === 2);
    const liveWebserver = page.locator(".ProjectList_Project_Card[data-project='webserver-archi-automation']");
    const snapshotPortfolio = page.locator(".ProjectList_Project_Card[data-project='React-OS-Portfolio-Style']");
    check("live public repo metadata is rendered", (await liveWebserver.locator(".ProjectList_Project_Description").innerText()) === "Live webserver description" && (await liveWebserver.locator(".ProjectList_Project_Meta").innerText()).includes("7") && (await liveWebserver.locator(".ProjectList_Topic").evaluateAll((els) => els.map((el) => el.innerText).join(","))) === "automation,shell");
    check("merged private snapshot entry keeps private badge and snapshot description", (await snapshotPortfolio.locator(".ProjectList_Badge[data-kind='private']").count()) === 1 && (await snapshotPortfolio.locator(".ProjectList_Project_Description").innerText()).includes("React 19 desktop-style portfolio"));
    check("live webserver languages are fetched and shown", (await liveWebserver.locator(".ProjectList_Language_Item").evaluateAll((els) => els.map((el) => el.dataset.language).join(","))) === "Shell,PHP");

    await page.click(".ProjectList_Refresh");
    await page.waitForFunction(() => document.querySelector(".ProjectList_Project_Card[data-project='React-OS-Portfolio-Style'] .ProjectList_Project_Description")?.textContent === "Live portfolio description");
    check("Refresh repeats the repos request", repoRequests.length === 2, JSON.stringify(repoRequests));
    const refreshedPortfolio = page.locator(".ProjectList_Project_Card[data-project='React-OS-Portfolio-Style']");
    check("public live portfolio replaces snapshot entry and removes private badge", (await refreshedPortfolio.locator(".ProjectList_Badge").count()) === 0 && (await refreshedPortfolio.locator(".ProjectList_Project_Meta").innerText()).includes("12") && (await refreshedPortfolio.locator(".ProjectList_Topic").evaluateAll((els) => els.map((el) => el.innerText).join(","))) === "react,portfolio");
    check("refreshed portfolio fetches live languages", languageRequests.includes(getLanguagesApiUrl("React-OS-Portfolio-Style")) && (await refreshedPortfolio.locator(".ProjectList_Language_Item").evaluateAll((els) => els.map((el) => el.dataset.language).join(","))) === "JavaScript,CSS");
    check("refreshed source stays live", (await page.locator(".ProjectList_Source").innerText()).trim() === "[ live ]");

    check("no console/page errors (live mock)", errors.length === 0, JSON.stringify(errors));
    await page.screenshot({ path: testInfo.outputPath("project_list_live.png") });
    await ctx.close();
    assertDone();
});
