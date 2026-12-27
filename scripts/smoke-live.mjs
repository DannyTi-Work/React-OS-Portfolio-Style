const LIVE_URL = process.env.LIVE_URL || "https://react-os-portfolio-style.vercel.app/";
const REQUIRED_MARKERS = ["DannyOS_Note_Draft", "Taskbar_Start_Menu", "No open applications", "ProjectList_Project_Card"];
const OLD_PLACEHOLDER = "Opened app will show here";

async function main() {
    const pageResponse = await fetch(LIVE_URL, {
        headers: { "Cache-Control": "no-cache" },
    });
    if (!pageResponse.ok) {
        throw new Error(`Live site returned HTTP ${pageResponse.status}`);
    }

    const html = await pageResponse.text();
    const assetPath = html.match(/\/assets\/index-[^"'\s>]+\.js/)?.[0];
    if (!assetPath) {
        throw new Error("Could not find the built JS asset in the live HTML");
    }

    const assetUrl = new URL(assetPath, LIVE_URL).toString();
    const jsResponse = await fetch(assetUrl, {
        headers: { "Cache-Control": "no-cache" },
    });
    if (!jsResponse.ok) {
        throw new Error(`Live JS asset returned HTTP ${jsResponse.status}`);
    }

    const js = await jsResponse.text();
    console.log(`Live URL: ${LIVE_URL}`);
    console.log(`JS asset: ${assetPath}`);

    let failed = false;
    for (const marker of REQUIRED_MARKERS) {
        const present = js.includes(marker);
        console.log(`${present ? "PASS" : "FAIL"}: bundle contains ${JSON.stringify(marker)}`);
        if (!present) failed = true;
    }

    const hasOldPlaceholder = js.includes(OLD_PLACEHOLDER);
    console.log(`${hasOldPlaceholder ? "FAIL" : "PASS"}: old Taskbar placeholder removed from bundle`);
    if (hasOldPlaceholder) failed = true;

    if (failed) {
        throw new Error(
            "Live site is NOT serving the current build. Check the Vercel deployment for react-os-portfolio-style (see docs/DEVELOPMENT.md)."
        );
    }

    console.log("Live site is serving the current Note + Taskbar + Project List build.");
}

main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
