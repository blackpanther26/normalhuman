import { test, expect, type Page } from "@playwright/test";
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const folder = (page: Page, f: string) =>
  page.locator("nav button").filter({ hasText: f }).click();
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
const launch = "Launch week schedule";
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (err) => {
    throw err;
  });
  await page.goto("/");
  await expect(button(page, /Launch week schedule/)).toBeVisible();
});
test("guest, filter, search and switch", async ({ page }) => {
  await expect(heading(page, launch)).toBeVisible();
  if (process.env.CAPTURE) await page.screenshot({ path: "../work/inbox.png" });
  await button(page, "Unread").click();
  await expect(button(page, /Launch week/)).toHaveCount(0);
  await page.getByLabel("Search mail").fill("Kyoto train");
  await button(page, /Kyoto/).click();
  await expect(page.getByText(/I booked the 8:40/).last()).toBeVisible();
  await page.getByLabel("Search mail").fill("unfindable");
  await button(page, "Clear filters").click();
  await page.getByLabel("Guest account").selectOption("studio@example.org");
  await expect(heading(page, "Portrait session booking")).toBeVisible();
  await expect(button(page, /Launch week/)).toHaveCount(0);
  await page.reload();
  await expect(heading(page, "Portrait session booking")).toBeVisible();
});
test("archive, labels, star, trash, restore, reset", async ({ page }) => {
  await button(page, "Unstar").click();
  await button(page, "More actions").click();
  await page.getByLabel("New label").fill("Priority");
  await button(page, "Add label").click();
  await button(page, "Archive to Done").click();
  await expect(button(page, /Launch week/)).toHaveCount(0);
  await folder(page, "Done");
  await button(page, "Move to Trash").click();
  await folder(page, "Trash");
  await button(page, "Restore").click();
  await page.reload();
  await folder(page, "Priority");
  await expect(heading(page, launch)).toBeVisible();
  await expect(button(page, "Star")).toBeVisible();
  await button(page, "Reset guest").click();
  await button(page, "Reset both accounts").click();
  await expect(button(page, "Unstar")).toBeVisible();
  await expect(page.locator("nav").getByText("Priority")).toHaveCount(0);
});
test("compose, autosave and send stay local", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (r) => {
    if (
      r.method() !== "GET" ||
      new URL(r.url()).origin !== new URL(page.url()).origin
    )
      calls.push(r.url());
  });
  await button(page, "Compose").click();
  await button(page, "Simulate send").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "valid email",
  );
  await page.getByLabel("To", { exact: true }).fill("friend@example.com");
  await page.getByLabel("Cc", { exact: true }).fill("team@example.net");
  await page.getByLabel("Subject", { exact: true }).fill("Private guest note");
  await page.getByLabel("Message body").fill("This is my draft");
  await button(page, "Save draft").click();
  await page.reload();
  await folder(page, "Drafts");
  await button(page, /Private guest note/).click();
  await button(page, "Edit draft").click();
  await expect(page.getByLabel("Message body")).toHaveText("This is my draft");
  await button(page, "Simulate send").click();
  await expect(heading(page, "Sent")).toBeVisible();
  await expect(page.locator("article")).toContainText("This is my draft");
  await expect(page.locator("article")).toContainText("team@example.net");
  expect(calls).toEqual([]);
});
test("assistant recovers from model failure and replies", async ({ page }) => {
  await page.evaluate(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: {
        availability: async () => "available",
        create: async () => {
          throw Error("busy");
        },
      },
      configurable: true,
    }),
  );
  await button(page, "Ask your inbox").click();
  await button(page, "When is the launch walkthrough?").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Thursday at 10 AM");
  await dialog.getByRole("button", { name: launch }).click();
  await button(page, "Summarize").click();
  await expect(page.locator(".answer")).toContainText("Local rules");
  await button(page, "Reply").click();
  await expect(page.getByLabel("To", { exact: true })).toHaveValue(
    "maya@example.org",
  );
  await page
    .getByLabel("Writing instructions")
    .fill("I will bring the slides.");
  await button(page, "Suggest draft").click();
  await button(page, "Insert at end").click();
  await expect(page.getByLabel("Message body")).toContainText(
    "bring the slides",
  );
  await button(page, "Autocomplete").click();
  await button(page, "Insert at end").click();
  await button(page, "Simulate send").click();
  await expect(page.locator("article")).toHaveCount(3);
  await expect(page.locator("article").last()).toContainText("questions");
});
test("mobile folders, reader, editor and theme", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/mail/");
  await button(page, /Launch week/).click();
  await expect(heading(page, launch)).toBeVisible();
  if (process.env.CAPTURE) await page.screenshot({ path: "../work/phone.png" });
  await button(page, "Reply").click();
  expect(
    await page
      .getByRole("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  await button(page, "Close").click();
  await button(page, "Back to list").click();
  await button(page, "Folders").click();
  await button(page, "Toggle theme").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await folder(page, "Drafts");
  await expect(button(page, /Launch week/)).toBeVisible();
});
test("invalid storage is preserved until reset", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("normalhuman.guest.v1", "{"));
  await page.reload();
  await expect(page.locator("main [role=alert]")).toContainText("temporary");
  expect(
    await page.evaluate(() => localStorage.getItem("normalhuman.guest.v1")),
  ).toBe("{");
  await page.locator("main [role=alert]").getByText("Reset guest").click();
  await button(page, "Reset both accounts").click();
  await expect(page.locator("main [role=alert]")).toHaveCount(0);
});
test("shortcuts, snooze, mute and read actions", async ({ page }) => {
  await button(page, "Snooze for one hour").click();
  await expect(button(page, /Launch week/)).toHaveCount(0);
  await folder(page, "Snoozed");
  await expect(heading(page, launch)).toBeVisible();
  await button(page, "Move to inbox").click();
  await page.keyboard.press("g");
  await page.keyboard.press("i");
  await button(page, "Mark unread").click();
  await button(page, "Mark read").click();
  await button(page, "More actions").click();
  await button(page, "Mute thread").click();
  await page.keyboard.press("Control+k");
  await page.getByPlaceholder("Find a command").fill("Done");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Muted", { exact: true })).toBeVisible();
  await button(page, "More actions").click();
  await button(page, "Unmute and move to inbox").click();
  await folder(page, "Inbox");
  await expect(heading(page, launch)).toBeVisible();
});
test("model adapter displays a successful mocked completion as text", async ({
  page,
}) => {
  await page.evaluate(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: {
        availability: async () => "available",
        create: async () => ({
          prompt: async (prompt: string) =>
            prompt.includes("overview") ? "wrong" : "<b>Test output</b>",
          destroy() {},
        }),
      },
      configurable: true,
    }),
  );
  await button(page, "Summarize").click();
  await expect(page.locator(".answer")).toContainText("On-device AI");
  await expect(page.locator(".answer")).toContainText("<b>Test output</b>");
  await expect(page.locator(".answer b")).toHaveCount(0);
});
test("a second browser has a fresh inbox", async ({
  page,
  browser,
  baseURL,
}) => {
  await button(page, "Move to Trash").click();
  const other = await browser.newPage({ baseURL });
  try {
    await other.goto("/");
    await expect(heading(other, launch)).toBeVisible();
    await expect(button(page, /Launch week/)).toHaveCount(0);
  } finally {
    await other.close();
  }
});
test("no model, no matches and no network delivery route", async ({ page }) => {
  await page.evaluate(() =>
    Object.defineProperty(window, "LanguageModel", {
      value: undefined,
      configurable: true,
    }),
  );
  await button(page, "Ask your inbox").click();
  await page.getByLabel("Question").fill("quokka");
  await button(page, "Ask").click();
  await expect(page.getByRole("dialog")).toContainText("No matching messages");
  await page.getByLabel("Question").fill("Kyoto");
  await button(page, "Ask").click();
  await expect(page.getByRole("dialog")).toContainText("Local rules");
  await expect(page.getByRole("dialog")).toContainText("8:40");
  const res = await page.request.get("/api/initial-sync");
  expect(res.status()).toBe(404);
});
test("storage failure leaves the mailbox usable", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "normalhuman.guest.v1")
        throw new DOMException("Full", "QuotaExceededError");
      write.call(this, k, v);
    };
  });
  await page.reload();
  await expect(page.locator("main [role=alert]")).toContainText("temporary");
  await button(page, "Archive to Done").click();
  await folder(page, "Done");
  await expect(heading(page, launch)).toBeVisible();
});
test("draft formatting, discard and local-only output", async ({ page }) => {
  await button(page, "Compose").click();
  await page.getByLabel("Subject", { exact: true }).fill("Test formatting");
  await page.getByLabel("To", { exact: true }).fill("test@example.net");
  await button(page, "Bold").click();
  await expect(page.getByLabel("Message body")).toBeFocused();
  await page.keyboard.type("Bold title");
  await button(page, "Simulate send").click();
  await expect(page.locator("article .prose-mail strong")).toHaveText(
    "Bold title",
  );
  await button(page, "Reply").click();
  page.once("dialog", (d) => d.accept());
  await button(page, "Discard").click();
  await expect(heading(page, "Test formatting")).toBeVisible();
  const response = await page.request.get("/");
  expect(response.headers()["content-security-policy"]).toContain(
    "form-action 'none'",
  );
});
