import {defineConfig, devices} from "@playwright/test";

export default defineConfig({
    testDir: "./tests",
    testMatch: "timingWindowUi.test.ts",
    reporter: "line",
    use: {baseURL: "http://127.0.0.1:4179"},
    projects: [
        {name: "new-york", use: {...devices["Desktop Chrome"], timezoneId: "America/New_York"}},
        {name: "auckland", use: {...devices["Desktop Chrome"], timezoneId: "Pacific/Auckland"}}
    ],
    webServer: {
        command: "npm run dev -- --host 127.0.0.1 --port 4179 --strictPort",
        url: "http://127.0.0.1:4179/pst/gui/tests/fixtures/timing-window.html",
        reuseExistingServer: false
    }
});
