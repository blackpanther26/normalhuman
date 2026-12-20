import { test, expect } from "@playwright/test";
import { fixture, click, png } from "./fixture";
test("HTML alternative renders styles, buttons and CID images with per-message remote consent", async ({
  page,
}) => {
  const loads: string[] = [];
  await page.route("https://assets.example/**", (r) => {
    loads.push(r.request().url());
    return r.fulfill({
      body: Buffer.from(png, "base64"),
      contentType: "image/png",
    });
  });
  const state = await fixture(page, "inline");
  await page.locator(".list .row").first().click();
  const frame = page.frameLocator('iframe[title="Formatted email"]');
  const title = frame.getByText("New sign-in on desktop");
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS("color", "rgb(23, 78, 166)");
  const link = frame.getByText("Review activity");
  await expect(link).toHaveCSS("background-color", "rgb(26, 115, 232)");
  await expect(link).toHaveAttribute("href", "https://example.org/review");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(frame.locator("img[alt=Embedded]")).toHaveJSProperty(
    "naturalWidth",
    1,
  );
  await expect(
    frame.locator("script,iframe,form,input,[onclick],[srcset]"),
  ).toHaveCount(0);
  await expect(frame.getByText("Unsafe link")).not.toHaveAttribute(
    "href",
    /.+/,
  );
  await expect(frame.locator(".unsafe")).toHaveCSS("position", "static");
  await expect(frame.locator(".unsafe")).toHaveCSS("background-image", "none");
  expect(loads).toEqual([]);
  await click(page, "Plain text");
  await expect(page.locator(".reader article")).toContainText("train departs");
  await click(page, "Show formatted email");
  await expect(title).toBeVisible();
  expect(loads).toEqual([]);
  await click(page, "Show images");
  await expect(frame.getByAltText("Account logo")).toHaveJSProperty(
    "naturalWidth",
    1,
  );
  expect(loads).toEqual(["https://assets.example/logo.png"]);
  await page.locator(".list .row").nth(1).click();
  await page.locator(".list .row").first().click();
  await expect(page.getByRole("button", { name: "Show images" })).toBeVisible();
  await expect.poll(() => state.labels).not.toContain("UNREAD");
  expect(state.sent).toHaveLength(0);
});
test("detached HTML loads from Gmail on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await fixture(page, "detached");
  await page.locator(".list .row").first().click();
  const frame = page.frameLocator('iframe[title="Formatted email"]');
  await expect(frame.getByText("Review activity")).toBeVisible();
  await expect
    .poll(() =>
      frame.locator("body").evaluate((el) => el.scrollWidth <= el.clientWidth),
    )
    .toBe(true);
});
test("unavailable HTML falls back to the message text", async ({ page }) => {
  await fixture(page, "missing");
  const response = page.waitForResponse((r) =>
    r.url().endsWith("/attachments/body"),
  );
  await page.locator(".list .row").first().click();
  expect((await response).status()).toBe(404);
  await expect(page.locator(".reader article")).toContainText("train departs");
  await expect(page.locator(".reader iframe")).toHaveCount(0);
});
