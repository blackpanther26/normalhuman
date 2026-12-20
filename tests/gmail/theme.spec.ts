import { expect, test } from "@playwright/test";
import { click, fixture } from "./fixture";

test("sign-in follows the device, then remembers an explicit theme across routes", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.route("https://accounts.google.com/gsi/client*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "window.google=undefined",
    }),
  );
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveClass(/dark/);
  await expect(page.locator(".login > div")).toHaveCSS(
    "background-color",
    "rgb(20, 20, 26)",
  );
  await expect(page.getByRole("button", { name: "Connect Gmail" })).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await click(page, "Toggle theme");
  await expect(root).toHaveClass(/light/);
  await page.goto("/mail/");
  await expect(root).toHaveClass(/light/);
  await click(page, "Toggle theme");
  await page.reload();
  await expect(root).toHaveClass(/dark/);
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(root).toHaveClass(/dark/);
});

test("AI preview follows the mailbox theme without another login", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await fixture(page);
  await page.locator(".list .row").first().click();
  await click(page, "Summarize");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("background-color", "rgb(20, 20, 26)");
  await expect(
    dialog.getByRole("button", { name: "Send to Cloudflare" }),
  ).toBeEnabled();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(dialog).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await click(page, "Cancel");
  await click(page, "Toggle theme");
  await click(page, "Sign out / switch");
  await expect(page.getByRole("heading", { name: /Your Gmail/ })).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("AI review and local fallback work after the Google script is gone", async ({
  page,
}) => {
  await fixture(page);
  await page.evaluate(() => {
    delete window.google;
  });
  await page.locator(".list .row").first().click();
  await click(page, "Summarize");
  await expect(
    page.getByRole("button", { name: "Send to Cloudflare" }),
  ).toBeEnabled();
  await click(page, "Use local rules");
  await expect(page.locator(".reader .answer")).toContainText("Local rules");
});
