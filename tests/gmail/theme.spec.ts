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

test("Google verification tracks the actual theme and sign-out keeps dark mode", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await fixture(page);
  await page.locator(".list .row").first().click();
  await click(page, "Summarize");
  const button = page.getByRole("button", { name: "Verify test account" });
  await expect(button).toHaveAttribute("data-google-theme", "filled_black");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(button).toHaveAttribute("data-google-theme", "outline");
  await click(page, "Cancel");
  await click(page, "Toggle theme");
  await click(page, "Summarize");
  await expect(button).toHaveAttribute("data-google-theme", "filled_black");
  await click(page, "Cancel");
  await click(page, "Sign out / switch");
  await expect(page.getByRole("heading", { name: /Your Gmail/ })).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("a missing Google verification widget explains the fallback and keeps local summaries available", async ({
  page,
}) => {
  await fixture(page);
  await page.evaluate(() => {
    delete window.google;
  });
  await page.locator(".list .row").first().click();
  await click(page, "Summarize");
  await expect(page.getByText(/verification is unavailable/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send to Cloudflare" }),
  ).toBeDisabled();
  await click(page, "Use local rules");
  await expect(page.locator(".reader .answer")).toContainText("Local rules");
});
