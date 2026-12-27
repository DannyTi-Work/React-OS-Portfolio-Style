import { test, expect } from "@playwright/test";
import {
    COMMITS_API_URL,
    PAGE_SIZE,
    README_URL,
    REPO_BRANCH,
    REPO_URL,
} from "../src/application/ProjectTimeline/timelineData.js";

const APP_URL = process.env.APP_URL || "http://127.0.0.1:4173/";

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const README_PATTERN = new RegExp(`^${escapeRegExp(README_URL)}$`);
const COMMITS_PATTERN = new RegExp(`^${escapeRegExp(COMMITS_API_URL)}\\?`);

function createChecker() {
    let failures = 0;
    const check = (name, condition, extra = "") => {
        console.log(`${condition ? "PASS" : "FAIL"}: ${name}${condition ? "" : " :: " + extra}`);
        if (!condition) failures += 1;
    };
    return { check, assertDone: () => expect(failures, `${failures} check(s) failed`).toBe(0) };
}

function makeCommit(index, prefix = "a") {
    const sha = `${prefix}${String(index).padStart(2, "0")}${"0123456789abcdef".repeat(3)}`.slice(0, 40);
    return {
        sha,
        commit: {
            message: `Commit ${index}: message ${index}`,
            author: { date: "2026-12-26T10:00:00Z" },
            committer: { date: "2026-12-26T10:00:00Z" },
        },
        html_url: `${REPO_URL}/commit/${sha}`,
    };
}

function linkHeader(lastPage) {
    return `<${COMMITS_API_URL}?sha=${REPO_BRANCH}&per_page=${PAGE_SIZE}&page=${lastPage}>; rel="last"`;
}

test("project timeline: snapshot fallback renders roadmap, 10 commits, 1/1 disabled pager", async ({ browser }, testInfo) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
        // The repo is private: ignore only the two expected GitHub probe 404s, never other failed resources.
        const locationUrl = message.location()?.url ?? "";
        const isExpectedRepoProbe404 = message.type() === "error"
            && message.text().includes("Failed to load resource: the server responded with a status of 404")
            && (README_PATTERN.test(locationUrl) || COMMITS_PATTERN.test(locationUrl));
        if (message.type() === "error" && !isExpectedRepoProbe404) {
            errors.push(`console: ${message.text()} (${locationUrl || "no-url"})`);
        }
    });
    const { check, assertDone } = createChecker();

    // Repo is private: both live endpoints fail -> snapshot fallback
    await page.route(README_PATTERN, (route) => route.fulfill({ status: 404, contentType: "text/plain", body: "Not Found" }));
    await page.route(COMMITS_PATTERN, (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{\"message\":\"Not Found\"}" }));

    await page.goto(APP_URL, { waitUntil: "networkidle" });
    await page.dblclick("#ProjectTimeline_Executable");
    await page.waitForSelector("#ProjectTimeline_App");
    await page.waitForSelector("[data-source='snapshot']");
    await page.waitForSelector(".ProjectTimeline_Commit_Entry");

    check("window title is Project Timeline", (await page.locator("#ProjectTimeline_App .ProjectTimeline_Title_Name").innerText()).includes("[ Project Timeline ]"));
    check("source indicator shows snapshot", (await page.locator(".ProjectTimeline_Source").innerText()).trim() === "[ snapshot ]");
    check("Start menu lists Project Timeline", (await (async () => {
        await page.click(".Taskbar_Start_Button");
        await page.waitForSelector(".Taskbar_Start_Menu");
        const texts = await page.locator(".Taskbar_Start_Menu_Item").evaluateAll((els) => els.map((el) => el.dataset.appId));
        await page.keyboard.press("Escape");
        return texts.join(",");
    })()) === "Introduction,Contact,Note,ProjectTimeline,ProjectList");
    check("taskbar shows ProjectTimeline entry active", (await page.locator(".Taskbar_Application_Entry[data-app-id='ProjectTimeline']").count()) === 1 && (await page.locator(".Taskbar_Application_Entry_Active[data-app-id='ProjectTimeline']").count()) === 1);

    const scrollPanes = await page.locator(".ProjectTimeline_Roadmap_Body, .ProjectTimeline_Commits_Body").evaluateAll((panes) => panes.map((pane) => {
        const labelledBy = pane.getAttribute("aria-labelledby");
        return {
            tabIndex: pane.tabIndex,
            role: pane.getAttribute("role"),
            labelledBy,
            labelText: labelledBy ? document.getElementById(labelledBy)?.textContent?.trim() ?? "" : "",
            overflowY: getComputedStyle(pane).overflowY,
        };
    }));
    check("both scroll panes are labelled keyboard-focusable regions with vertical scrolling", scrollPanes.length === 2 && scrollPanes.every((pane) => pane.tabIndex === 0 && pane.role === "region" && pane.labelText.length > 0 && pane.overflowY === "auto"), JSON.stringify(scrollPanes));
    await page.locator(".ProjectTimeline_Roadmap_Body").focus();
    check("roadmap pane receives keyboard focus", await page.locator(".ProjectTimeline_Roadmap_Body").evaluate((pane) => document.activeElement === pane));

    const roadmapText = await page.locator(".ProjectTimeline_Roadmap_Body").innerText();
    check("roadmap shows Ideal and Todo List sections", roadmapText.includes("Ideal") && roadmapText.includes("Todo List"));
    check("roadmap includes nested Todo subsections and excludes README intro", roadmapText.includes("Draggable Component") && roadmapText.includes("Project List Tab") && !roadmapText.includes("My Portfolio Page Source Code"));
    const checkboxInfo = await page.locator(".ProjectTimeline_Roadmap_Body input[type='checkbox']").evaluateAll((inputs) => ({ total: inputs.length, checked: inputs.filter((input) => input.checked).length, disabled: inputs.every((input) => input.disabled) }));
    check("roadmap renders disabled task-list checkboxes (checked and unchecked)", checkboxInfo.total > 0 && checkboxInfo.checked > 0 && checkboxInfo.checked < checkboxInfo.total && checkboxInfo.disabled, JSON.stringify(checkboxInfo));

    const entries = page.locator(".ProjectTimeline_Commit_Entry");
    check("snapshot shows 10 commit entries", (await entries.count()) === 10, String(await entries.count()));
    const firstEntry = entries.first();
    check("commit entry has date, message, short SHA link", (await firstEntry.locator(".ProjectTimeline_Commit_Date").innerText()).match(/^\[ \d{2}\/\d{2}\/\d{4} \| \d{2}:\d{2}:\d{2} \]$/) !== null && (await firstEntry.locator(".ProjectTimeline_Commit_Message").innerText()).length > 0 && (await firstEntry.locator(".ProjectTimeline_Commit_Sha").innerText()).length === 7 && (await firstEntry.locator(".ProjectTimeline_Commit_Sha").getAttribute("href")).startsWith(`${REPO_URL}/commit/`));
    check("commit link opens in new tab safely", (await firstEntry.locator(".ProjectTimeline_Commit_Sha").getAttribute("target")) === "_blank" && (await firstEntry.locator(".ProjectTimeline_Commit_Sha").getAttribute("rel")) === "noreferrer");

    const pagerText = await page.locator(".ProjectTimeline_Page_Indicator").innerText();
    check("snapshot pager shows Page 1 of 1", pagerText.trim() === "Page 1 of 1", pagerText);
    const prevButton = page.getByRole("button", { name: "Prev" });
    const nextButton = page.getByRole("button", { name: "Next" });
    check("snapshot pager Prev/Next disabled", await prevButton.isDisabled() && await nextButton.isDisabled());

    const bounds = await page.evaluate(() => {
        const win = document.querySelector("#ProjectTimeline_App").getBoundingClientRect();
        const taskbar = document.querySelector(".Taskbar_Container").getBoundingClientRect();
        return { bottom: win.bottom, taskbarTop: taskbar.top, height: win.height };
    });
    check("window fits above Taskbar at 1366x768", bounds.bottom <= bounds.taskbarTop + 1 && bounds.height > 300, JSON.stringify(bounds));
    await page.screenshot({ path: testInfo.outputPath("project_timeline_snapshot.png") });

    await page.click(".Taskbar_Start_Button");
    await page.waitForSelector(".Taskbar_Start_Menu");
    await page.click(".Taskbar_Start_Menu_Item[data-app-id='Introduction']");
    await page.waitForSelector("#Introduction_App");
    await page.waitForTimeout(300);
    check("opening another app moves taskbar focus away", (await page.locator(".Taskbar_Application_Entry_Active").getAttribute("data-app-id")) === "Introduction");
    await page.click(".Taskbar_Application_Entry[data-app-id='ProjectTimeline']");
    await page.waitForTimeout(100);
    check("clicking ProjectTimeline taskbar entry restores focus", (await page.locator(".Taskbar_Application_Entry_Active").getAttribute("data-app-id")) === "ProjectTimeline");

    check("no unexpected console/page errors (snapshot)", errors.length === 0, JSON.stringify(errors));
    await ctx.close();
    assertDone();
});

test("project timeline: mocked live GitHub data renders roadmap checkboxes and paginates", async ({ browser }, testInfo) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => { if (message.type() === "error") errors.push(`console: ${message.text()}`); });
    const { check, assertDone } = createChecker();

    const liveReadme = `# Mock Project README\n\nIntro text should not appear in the roadmap.\n\n## 💡 Ideal\n- Build a Pokédex\n- Ship the portfolio\n\n## ✅ Todo List\n\n### Core\n- [X] Finished task\n- [ ] Remaining task\n\n## Hidden\n- Hidden section item\n`;
    const commitRequests = [];
    let releaseLiveData;
    const liveDataGate = new Promise((resolve) => {
        releaseLiveData = resolve;
    });

    await page.route(README_PATTERN, async (route) => {
        await liveDataGate;
        return route.fulfill({
            status: 200,
            contentType: "text/plain",
            headers: { "access-control-allow-origin": "*" },
            body: liveReadme,
        });
    });
    await page.route(COMMITS_PATTERN, async (route) => {
        const url = new URL(route.request().url());
        commitRequests.push(url);
        await liveDataGate;
        const pageNumber = Number(url.searchParams.get("page") || "1");
        const commits = pageNumber === 1
            ? Array.from({ length: PAGE_SIZE }, (_, index) => makeCommit(index + 1, "a"))
            : [makeCommit(11, "b"), makeCommit(12, "b")];
        const nextPage = Math.min(pageNumber + 1, 2);
        return route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: {
                link: `<${COMMITS_API_URL}?sha=${REPO_BRANCH}&per_page=${PAGE_SIZE}&page=${nextPage}>; rel="next", ${linkHeader(2)}`,
                "access-control-expose-headers": "Link",
                "access-control-allow-origin": "*",
            },
            body: JSON.stringify(commits),
        });
    });

    await page.goto(APP_URL, { waitUntil: "networkidle" });
    await page.click(".Taskbar_Start_Button");
    await page.click(".Taskbar_Start_Menu_Item[data-app-id='ProjectTimeline']");
    await page.waitForSelector("#ProjectTimeline_App");
    await page.waitForSelector(".ProjectTimeline_Status");
    check("initial live load shows no false snapshot indicator", (await page.locator(".ProjectTimeline_Source").count()) === 0 && (await page.locator(".ProjectTimeline_Roadmap_Body").innerText()).includes("Loading roadmap..."));
    releaseLiveData();
    await page.waitForSelector("[data-source='live']");
    await page.waitForSelector(".ProjectTimeline_Commit_Entry");

    check("source indicator shows live", (await page.locator(".ProjectTimeline_Source").innerText()).trim() === "[ live ]");
    const roadmapText = await page.locator(".ProjectTimeline_Roadmap_Body").innerText();
    check("live roadmap renders Ideal and Todo only", roadmapText.includes("Build a Pokédex") && roadmapText.includes("Finished task") && roadmapText.includes("Remaining task") && !roadmapText.includes("Intro text should not appear") && !roadmapText.includes("Hidden section item"), roadmapText);
    const checkboxInfo = await page.locator(".ProjectTimeline_Roadmap_Body input[type='checkbox']").evaluateAll((inputs) => inputs.map((input) => ({ checked: input.checked, disabled: input.disabled })));
    check("live roadmap checkboxes checked/unchecked and disabled", checkboxInfo.length === 2 && checkboxInfo[0].checked === true && checkboxInfo[1].checked === false && checkboxInfo.every((item) => item.disabled), JSON.stringify(checkboxInfo));

    const prevButton = page.getByRole("button", { name: "Prev" });
    const nextButton = page.getByRole("button", { name: "Next" });
    check("page 1 shows 10 commits and Page 1 of 2", (await page.locator(".ProjectTimeline_Commit_Entry").count()) === PAGE_SIZE && (await page.locator(".ProjectTimeline_Page_Indicator").innerText()).trim() === "Page 1 of 2");
    check("page 1 Prev disabled, Next enabled", await prevButton.isDisabled() && await nextButton.isEnabled());
    check("page 1 shows a010123 short sha and commit message", (await page.locator(".ProjectTimeline_Commit_Sha").first().innerText()) === "a010123" && (await page.locator(".ProjectTimeline_Commit_Message").first().innerText()) === "Commit 1: message 1");

    await nextButton.click();
    await page.waitForFunction(() => document.querySelector(".ProjectTimeline_Page_Indicator")?.textContent.trim() === "Page 2 of 2");
    check("commit requests use sha=main, per_page=10, and pages 1 and 2", commitRequests.length >= 2 && commitRequests.every((url) => url.searchParams.get("sha") === REPO_BRANCH && url.searchParams.get("per_page") === String(PAGE_SIZE)) && ["1", "2"].every((pageNumber) => commitRequests.some((url) => url.searchParams.get("page") === pageNumber)), JSON.stringify(commitRequests.map((url) => url.href)));
    check("page 2 shows 2 commits and Page 2 of 2", (await page.locator(".ProjectTimeline_Commit_Entry").count()) === 2 && (await page.locator(".ProjectTimeline_Commit_Sha").first().innerText()) === "b110123");
    check("page 2 Prev enabled, Next disabled", await prevButton.isEnabled() && await nextButton.isDisabled());

    await prevButton.click();
    await page.waitForFunction(() => document.querySelector(".ProjectTimeline_Page_Indicator")?.textContent.trim() === "Page 1 of 2");
    check("Prev returns to page 1 with 10 commits", (await page.locator(".ProjectTimeline_Commit_Entry").count()) === PAGE_SIZE);
    check("no console/page errors (live mock)", errors.length === 0, JSON.stringify(errors));
    await page.screenshot({ path: testInfo.outputPath("project_timeline_live.png") });
    await ctx.close();
    assertDone();
});

test("project timeline: live page 2 failure falls back to snapshot page 1 of 1", async ({ browser }, testInfo) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
        const locationUrl = message.location()?.url ?? "";
        const isExpectedCommitsFailure = message.type() === "error"
            && COMMITS_PATTERN.test(locationUrl)
            && message.text().includes("Failed to load resource");
        if (message.type() === "error" && !isExpectedCommitsFailure) {
            errors.push(`console: ${message.text()} (${locationUrl || "no-url"})`);
        }
    });
    const { check, assertDone } = createChecker();

    const liveReadme = "## 💡 Ideal\n- Live roadmap item\n";
    await page.route(README_PATTERN, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: liveReadme }));
    await page.route(COMMITS_PATTERN, (route) => {
        const url = new URL(route.request().url());
        if (url.searchParams.get("page") === "2") {
            return route.fulfill({
                status: 500,
                contentType: "application/json",
                headers: { "access-control-allow-origin": "*" },
                body: "{\"message\":\"rate limited\"}",
            });
        }
        return route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: {
                link: `<${COMMITS_API_URL}?sha=${REPO_BRANCH}&per_page=${PAGE_SIZE}&page=2>; rel="next", ${linkHeader(2)}`,
                "access-control-expose-headers": "Link",
                "access-control-allow-origin": "*",
            },
            body: JSON.stringify(Array.from({ length: PAGE_SIZE }, (_, index) => makeCommit(index + 1, "a"))),
        });
    });

    await page.goto(APP_URL, { waitUntil: "networkidle" });
    await page.dblclick("#ProjectTimeline_Executable");
    await page.waitForSelector("#ProjectTimeline_App");
    await page.waitForSelector("[data-source='live']");
    const nextButton = page.getByRole("button", { name: "Next" });
    check("live page 1 shows Page 1 of 2 with Next enabled", (await page.locator(".ProjectTimeline_Page_Indicator").innerText()).trim() === "Page 1 of 2" && await nextButton.isEnabled());

    await nextButton.click();
    await page.waitForSelector("[data-source='snapshot']");
    await page.waitForFunction(() => document.querySelector(".ProjectTimeline_Page_Indicator")?.textContent.trim() === "Page 1 of 1");
    check("failed live page 2 falls back to snapshot instead of bouncing to cached live page 1", (await page.locator(".ProjectTimeline_Source").innerText()).trim() === "[ snapshot ]" && (await page.locator(".ProjectTimeline_Page_Indicator").innerText()).trim() === "Page 1 of 1");
    const prevButton = page.getByRole("button", { name: "Prev" });
    check("snapshot fallback disables Prev and Next", await prevButton.isDisabled() && await nextButton.isDisabled());
    check("snapshot fallback renders 10 newest commits", (await page.locator(".ProjectTimeline_Commit_Entry").count()) === PAGE_SIZE);
    check("no unexpected console/page errors (fallback after live failure)", errors.length === 0, JSON.stringify(errors));
    await page.screenshot({ path: testInfo.outputPath("project_timeline_live_failure_fallback.png") });
    await ctx.close();
    assertDone();
});
