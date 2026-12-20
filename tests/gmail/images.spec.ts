import { newsletter } from "./newsletter";
import { test, expect } from "@playwright/test";
import { fixture, click, png } from "./fixture";
test("dark mailbox and newsletter contrast, original colors and session image loading", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("https://assets.example/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    requests.push(path);
    if (path === "/absent") return r.fulfill({ status: 404, body: "" });
    if (path === "/map")
      return r.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 100" width="500" height="100"><rect width="500" height="100" fill="#38306f" rx="12"/><path d="M30 60 H200 L238 38 H470" fill="none" stroke="#aca0ff" stroke-width="6"/><circle cx="30" cy="60" r="10" fill="#ffe6b9"/><circle cx="470" cy="38" r="10" fill="#ffe6b9"/></svg>`,
      });
    return r.fulfill({
      body: Buffer.from(png, "base64"),
      contentType: "image/png",
    });
  });
  await fixture(page, "inline", newsletter);
  await click(page, "Toggle theme");
  await page.locator(".list .row").first().click();
  const frame = page.frameLocator('iframe[title="Formatted email"]');
  await expect(frame.getByText("Your journey is coming up")).toHaveCSS(
    "color",
    "rgb(240, 239, 248)",
  );
  await expect(frame.locator("html")).toHaveCSS(
    "background-color",
    "rgb(27, 28, 36)",
  );
  await expect(frame.getByAltText("Embedded")).toHaveJSProperty(
    "naturalWidth",
    1,
  );
  await expect(frame.locator("img:not([src])")).toHaveCount(0);
  expect(requests).toEqual([]);
  const contrast = await page
    .locator(
      ".brand,.index,.row strong,.row small,.row .text-muted-foreground,.bar h1,.bar select,.sidebar nav button,.sidefoot p,.reader .icon,.reading h2,.reading small,.reading strong,.field",
    )
    .evaluateAll((els) => {
      function luminance(rgb: string) {
        const [r, g, b] = rgb
          .match(/\d+/g)!
          .slice(0, 3)
          .map((v) => {
            const c = Number(v) / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
        return r! * 0.2126 + g! * 0.7152 + b! * 0.0722;
      }
      return els
        .filter((el) => el.getClientRects().length)
        .map((el) => {
          let ancestor = el;
          while (
            getComputedStyle(ancestor).backgroundColor === "rgba(0, 0, 0, 0)" &&
            ancestor.parentElement
          )
            ancestor = ancestor.parentElement;
          return (
            (luminance(getComputedStyle(el).color) + 0.05) /
            (luminance(getComputedStyle(ancestor).backgroundColor) + 0.05)
          );
        });
    });
  expect(contrast.length).toBeGreaterThan(15);
  expect(Math.min(...contrast)).toBeGreaterThanOrEqual(4.5);
  await page.getByLabel("Show images for this session").check();
  await expect(frame.getByAltText("Railway map")).toHaveJSProperty(
    "naturalWidth",
    500,
  );
  await expect(frame.getByAltText("Train")).toHaveJSProperty("naturalWidth", 1);
  await expect(frame.getByAltText("Ticket")).toHaveJSProperty(
    "naturalWidth",
    1,
  );
  expect(requests.slice().sort()).toEqual([
    "/absent",
    "/map",
    "/ticket",
    "/train",
  ]);
  if (process.env.CAPTURE)
    await page.screenshot({ path: "../work/reader-dark.png" });
  await click(page, "Original colors");
  await expect(frame.locator("h2")).toHaveCSS("color", "rgb(32, 32, 32)");
  await click(page, "Dark email");
  await click(page, "Toggle theme");
  await expect(frame.locator("h2")).toHaveCSS("color", "rgb(32, 32, 32)");
  expect(requests).toHaveLength(4);
  await page.locator(".list .row").nth(1).click();
  await page.locator(".list .row").first().click();
  await expect(frame.getByAltText("Railway map")).toHaveJSProperty(
    "naturalWidth",
    500,
  );
  await page.getByLabel("Show images for this session").uncheck();
  await expect(
    page.getByRole("button", { name: "Show images", exact: true }),
  ).toBeVisible();
});
test("unavailable remote images show useful fallback text and can retry", async ({
  page,
}) => {
  let success = false;
  await page.route("https://assets.example/**", (r) =>
    success
      ? r.fulfill({
          contentType: "image/png",
          body: Buffer.from(png, "base64"),
        })
      : r.fulfill({ status: 404, body: "" }),
  );
  await fixture(
    page,
    "inline",
    '<img src="https://assets.example/logo" alt="Company logo" height="500"><p>Event invitation</p>',
  );
  await page.locator(".list .row").first().click();
  await click(page, "Show images");
  const frame = page.frameLocator('iframe[title="Formatted email"]');
  await expect(
    page.getByText("Some images are unavailable.", { exact: false }),
  ).toBeVisible();
  await expect(frame.getByText("Company logo")).toBeVisible();
  await expect(frame.locator("img")).toHaveCount(0);
  success = true;
  await click(page, "Retry images");
  await expect(frame.getByAltText("Company logo")).toHaveJSProperty(
    "naturalWidth",
    1,
  );
});
