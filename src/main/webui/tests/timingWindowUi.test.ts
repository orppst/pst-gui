import {test, expect} from "@playwright/test";

test.beforeEach(async ({page}) => {
    await page.route("**/pst/api/**", async route => {
        await route.fulfill({json: route.request().method() === "GET" ? [] : {}});
    });
    await page.goto("/pst/gui/tests/fixtures/timing-window.html");
    await page.getByRole("tab", {name: "Timing Windows (optional)"}).click();
});

test("editing a note preserves the existing UTC instant", async ({page}) => {
    await expect(page.getByLabel("Start date (UTC)")).toHaveValue("2030/03/10");
    await expect(page.getByLabel("Start time (UTC)")).toHaveValue("02:30:12.123");
    await page.getByPlaceholder("add optional note").fill("updated");

    const request = page.waitForRequest(request =>
        request.method() === "PUT" && request.url().endsWith("/timingWindows/40"));
    await page.getByRole("button", {name: "Save"}).click();
    expect((await request).postDataJSON()).toMatchObject({
        startTime: "2030-03-10T02:30:12.123456789Z",
        endTime: "2030-03-10T04:45:00Z",
        note: "updated"
    });
});

test("editing an existing time saves the selected UTC time", async ({page}) => {
    await page.getByLabel("Start time (UTC)").fill("01:15");
    const request = page.waitForRequest(request =>
        request.method() === "PUT" && request.url().endsWith("/timingWindows/40"));
    await page.getByRole("button", {name: "Save"}).click();
    expect((await request).postDataJSON()).toMatchObject({
        startTime: "2030-03-10T01:15:00.000Z",
        endTime: "2030-03-10T04:45:00Z"
    });
});

test("adding a window saves UTC dates and rejects an end before its start", async ({page}) => {
    await page.getByRole("button", {name: "Add", exact: true}).click();
    await page.getByRole("button", {name: "Window 2"}).click();
    const startDate = page.getByLabel("Start date (UTC)").nth(1);
    const startTime = page.getByLabel("Start time (UTC)").nth(1);
    const endDate = page.getByLabel("End date (UTC)").nth(1);
    const endTime = page.getByLabel("End time (UTC)").nth(1);
    await expect(page.getByRole("button", {name: "Save"})).toBeDisabled();

    await startDate.fill("2030/03/10");
    await startDate.blur();
    await startTime.fill("02:30");
    await endDate.fill("2030/03/10");
    await endDate.blur();
    await endTime.fill("01:30");
    await expect(page.getByText("End must not be before start")).toBeVisible();
    await expect(page.getByRole("button", {name: "Save"})).toBeDisabled();
    await endTime.fill("03:45");

    const request = page.waitForRequest(request =>
        request.method() === "POST" && request.url().endsWith("/observations/10/constraints"));
    await page.getByRole("button", {name: "Save"}).click();
    expect((await request).postDataJSON()).toMatchObject({
        startTime: "2030-03-10T02:30:00.000Z",
        endTime: "2030-03-10T03:45:00.000Z"
    });
});
