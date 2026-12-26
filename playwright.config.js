import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "./tests",
    fullyParallel: false,
    workers: 1,
    timeout: 120_000,
    expect: {
        timeout: 10_000,
    },
    reporter: [["list"]],
    use: {
        headless: true,
        baseURL: "http://127.0.0.1:4173",
    },
    webServer: {
        command: "npm run build && npm run preview -- --port 4173 --strictPort --host 127.0.0.1",
        url: "http://127.0.0.1:4173",
        reuseExistingServer: false,
        timeout: 120_000,
    },
});
