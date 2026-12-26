import { test, expect } from "@playwright/test";

const APP_URL = process.env.APP_URL || "http://127.0.0.1:4173/";
const README_PATTERN = /^https:\/\/raw\.githubusercontent\.com\/DannyTi-Work\/React-OS-Portfolio-Style\/main\/README\.md$/;
const COMMITS_PATTERN = /^https:\/\/api\.github\.com\/repos\/DannyTi-Work\/React-OS-Portfolio-Style\/commits\?/;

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
        html_url: `https://github.com/DannyTi-Work/React-OS-Portfolio-Style/commit/${sha}`,
    };
}

test("project timeline: snapshot fallback renders roadmap, 10 commits, 1/1 disabled pager", async ({ browser }, testInfo) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
        // The repo is private: the 404 probes for live GitHub data are expected network logs.
        if (message.type() === "error" && !message.text().includes("Failed to load resource: the server responded with a status of 404")) {
            errors.push(`console: ${message.text()}`);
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
    })()) === "Introduction,Contact,Note,ProjectTimeline");
    check("taskbar shows ProjectTimeline entry active", (await page.locator(".Taskbar_Application_Entry[data-app-id='ProjectTimeline']").count()) === 1 && (await page.locator(".Taskbar_Application_Entry_Active[data-app-id='ProjectTimeline']").count()) === 1);

    const roadmapText = await page.locator(".ProjectTimeline_Roadmap_Body").innerText();
    check("roadmap shows Ideal and Todo List sections", roadmapText.includes("Ideal") && roadmapText.includes("Todo List"));
    check("roadmap includes nested Todo subsections and excludes README intro", roadmapText.includes("Draggable Component") && roadmapText.includes("Project List Tab") && !roadmapText.includes("My Portfolio Page Source Code"));
    const checkboxInfo = await page.locator(".ProjectTimeline_Roadmap_Body input[type='checkbox']").evaluateAll((inputs) => ({ total: inputs.length, checked: inputs.filter((input) => input.checked).length, disabled: inputs.every((input) => input.disabled) }));
    check("roadmap renders disabled task-list checkboxes (checked and unchecked)", checkboxInfo.total > 0 && checkboxInfo.checked > 0 && checkboxInfo.checked < checkboxInfo.total && checkboxInfo.disabled, JSON.stringify(checkboxInfo));

    const entries = page.locator(".ProjectTimeline_Commit_Entry");
    check("snapshot shows 10 commit entries", (await entries.count()) === 10, String(await entries.count()));
    const firstEntry = entries.first();
    check("commit entry has date, message, short SHA link", (await firstEntry.locator(".ProjectTimeline_Commit_Date").innerText()).match(/^\[ \d{2}\/\d{2}\/\d{4} \| \d{2}:\d{2}:\d{2} \]$/) !== null && (await firstEntry.locator(".ProjectTimeline_Commit_Message").innerText()).length > 0 && (await firstEntry.locator(".ProjectTimeline_Commit_Sha").innerText()).length === 7 && (await firstEntry.locator(".ProjectTimeline_Commit_Sha").getAttribute("href")).startsWith("https://github.com/DannyTi-Work/React-OS-Portfolio-Style/commit/"));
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
    check("no console/page errors (snapshot)", errors.length === 0, JSON.stringify(errors));
    await page.screenshot({ path: testInfo.outputPath("project_timeline_snapshot.png") });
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

    await page.route(README_PATTERN, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: liveReadme }));
    await page.route(COMMITS_PATTERN, (route) => {
        const url = new URL(route.request().url());
        const pageNumber = Number(url.searchParams.get("page") || "1");
        const commits = pageNumber === 1
            ? Array.from({ length: 10 }, (_, index) => makeCommit(index + 1, "a"))
            : [makeCommit(11, "b"), makeCommit(12, "b")];
        return route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: {
                link: `<https://api.github.com/repos/DannyTi-Work/React-OS-Portfolio-Style/commits?sha=main&per_page=10&page=2>; rel="next", <https://api.github.com/repos/DannyTi-Work/React-OS-Portfolio-Style/commits?sha=main&per_page=10&page=2>; rel="last"`,
                "access-control-expose-headers": "Link",
            },
            body: JSON.stringify(commits),
        });
    });

    await page.goto(APP_URL, { waitUntil: "networkidle" });
    await page.click(".Taskbar_Start_Button");
    await page.click(".Taskbar_Start_Menu_Item[data-app-id='ProjectTimeline']");
    await page.waitForSelector("#ProjectTimeline_App");
    await page.waitForSelector("[data-source='live']");
    await page.waitForSelector(".ProjectTimeline_Commit_Entry");

    check("source indicator shows live", (await page.locator(".ProjectTimeline_Source").innerText()).trim() === "[ live ]");
    const roadmapText = await page.locator(".ProjectTimeline_Roadmap_Body").innerText();
    check("live roadmap renders Ideal and Todo only", roadmapText.includes("Build a Pokédex") && roadmapText.includes("Finished task") && roadmapText.includes("Remaining task") && !roadmapText.includes("Intro text should not appear") && !roadmapText.includes("Hidden section item"), roadmapText);
    const checkboxInfo = await page.locator(".ProjectTimeline_Roadmap_Body input[type='checkbox']").evaluateAll((inputs) => inputs.map((input) => ({ checked: input.checked, disabled: input.disabled })));
    check("live roadmap checkboxes checked/unchecked and disabled", checkboxInfo.length === 2 && checkboxInfo[0].checked === true && checkboxInfo[1].checked === false && checkboxInfo.every((item) => item.disabled), JSON.stringify(checkboxInfo));

    const prevButton = page.getByRole("button", { name: "Prev" });
    const nextButton = page.getByRole("button", { name: "Next" });
    check("page 1 shows 10 commits and Page 1 of 2", (await page.locator(".ProjectTimeline_Commit_Entry").count()) === 10 && (await page.locator(".ProjectTimeline_Page_Indicator").innerText()).trim() === "Page 1 of 2");
    check("page 1 Prev disabled, Next enabled", await prevButton.isDisabled() && await nextButton.isEnabled());
    check("page 1 shows a010123 short sha and commit message", (await page.locator(".ProjectTimeline_Commit_Sha").first().innerText()) === "a010123" && (await page.locator(".ProjectTimeline_Commit_Message").first().innerText()) === "Commit 1: message 1");

    await nextButton.click();
    await page.waitForFunction(() => document.querySelector(".ProjectTimeline_Page_Indicator")?.textContent.trim() === "Page 2 of 2");
    check("page 2 shows 2 commits and Page 2 of 2", (await page.locator(".ProjectTimeline_Commit_Entry").count()) === 2 && (await page.locator(".ProjectTimeline_Commit_Sha").first().innerText()) === "b110123");
    check("page 2 Prev enabled, Next disabled", await prevButton.isEnabled() && await nextButton.isDisabled());

    await prevButton.click();
    await page.waitForFunction(() => document.querySelector(".ProjectTimeline_Page_Indicator")?.textContent.trim() === "Page 1 of 2");
    check("Prev returns to page 1 with 10 commits", (await page.locator(".ProjectTimeline_Commit_Entry").count()) === 10);
    check("no console/page errors (live mock)", errors.length === 0, JSON.stringify(errors));
    await page.screenshot({ path: testInfo.outputPath("project_timeline_live.png") });
    await ctx.close();
    assertDone();
});
