import { test, expect, type Page } from "@playwright/test";
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
async function guestTool(page: Page, action: string) {
  await button(page, "Guest tools").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: action, exact: true })
    .click();
}
const folder = (page: Page, f: string) =>
  ["Done", "Snoozed", "Trash"].includes(f)
    ? guestTool(page, f)
    : page.locator("nav button").filter({ hasText: f }).click();
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
const launch = "Launch week schedule";
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (err) => {
    throw err;
  });
  await page.goto("/demo/");
  await expect(button(page, /Launch week schedule/)).toBeVisible();
});
test("guest, filter, search and switch", async ({ page }) => {
  await expect(heading(page, launch)).toBeVisible();
  await page.getByLabel("Filter", { exact: true }).selectOption("unread");
  await expect(button(page, /Launch week/)).toHaveCount(0);
  await page.getByLabel("Search mail").fill("Kyoto train");
  await button(page, /Kyoto/).click();
  await expect(
    page.frameLocator("iframe").getByText(/I booked the 8:40/),
  ).toBeVisible();
  await page.getByLabel("Search mail").fill("unfindable");
  await button(page, "Clear filters").click();
  await button(page, "Exit / switch").click();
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
  await button(page, "More actions").click();
  await button(page, "Move to Trash").click();
  await folder(page, "Trash");
  await button(page, "Restore").click();
  await page.reload();
  await folder(page, "Priority");
  await expect(heading(page, launch)).toBeVisible();
  await expect(button(page, "Star")).toBeVisible();
  await guestTool(page, "Reset guest");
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
  await expect(
    page.frameLocator("article iframe").locator("body"),
  ).toContainText("This is my draft");
  await expect(page.locator("article")).toContainText("team@example.net");
  expect(calls).toEqual([]);
});
test("demo uses local rules for answers and replies", async ({ page }) => {
  await guestTool(page, "Ask your inbox");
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
  await button(page, "Suggest reply").click();
  await button(page, "Insert at end").click();
  await expect(page.getByLabel("Message body")).toContainText(
    "bring the slides",
  );
  await button(page, "Autocomplete").click();
  await button(page, "Insert at end").click();
  await button(page, "Simulate send").click();
  await expect(page.locator("article")).toHaveCount(3);
  const reply = page.locator("article").last();
  await expect(reply.frameLocator("iframe").locator("body")).toContainText(
    "questions",
  );
  await reply.getByRole("button", { name: "Plain text" }).click();
  await expect(reply).toContainText("questions");
});
test("mobile folders, reader, editor and theme", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/demo/");
  await button(page, /Launch week/).click();
  await expect(heading(page, launch)).toBeVisible();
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
  await button(page, "More actions").click();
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
test("demo suggestions never request cloud AI", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/write/**", (r) => {
    calls.push(r.request().url());
    return r.abort();
  });
  await button(page, "Summarize").click();
  await expect(page.locator(".answer")).toContainText("Local rules · Demo");
  expect(calls).toEqual([]);
});
test("a second browser has a fresh inbox", async ({
  page,
  browser,
  baseURL,
}) => {
  await button(page, "More actions").click();
  await button(page, "Move to Trash").click();
  const other = await browser.newPage({ baseURL });
  try {
    await other.goto("/demo/");
    await expect(heading(other, launch)).toBeVisible();
    await expect(button(page, /Launch week/)).toHaveCount(0);
  } finally {
    await other.close();
  }
});
test("no model, no matches and no network delivery route", async ({ page }) => {
  await guestTool(page, "Ask your inbox");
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
  await expect(
    page.frameLocator("article iframe").locator("strong"),
  ).toHaveText("Bold title");
  await button(page, "Reply").click();
  page.once("dialog", (d) => d.accept());
  await button(page, "Discard").click();
  await expect(heading(page, "Test formatting")).toBeVisible();
  const response = await page.request.get("/");
  expect(response.headers()["content-security-policy"]).toContain(
    "form-action 'none'",
  );
});

test("guest search uses local vectors and isolates sample accounts", async ({
  page,
}) => {
  test.setTimeout(75000);
  const outbound: string[] = [];
  const origin = new URL(page.url()).origin;
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (
      url.origin !== origin ||
      url.pathname.startsWith("/api/") ||
      request.method() !== "GET"
    )
      outbound.push(url.pathname);
  });
  const mode = page.getByLabel("Search mode");
  const term = page.getByLabel("Search mail");
  const status = page.locator(".index");
  await expect(mode.locator("option")).toHaveText([
    "Keyword",
    "Semantic",
    "Hybrid",
  ]);
  await expect(status).toContainText("8 indexed");
  await page.getByLabel("Filter", { exact: true }).selectOption("star");
  await expect(page.locator(".row")).toHaveCount(2);
  await button(page, "Clear").click();
  await term.fill("budget");
  await button(page, "Search").click();
  await expect(page.locator(".row")).toContainText("Studio budget approved");
  await button(page, "Enable semantic search").click();
  await expect(status).toContainText("8 vectors", { timeout: 40000 });
  for (const value of ["vector", "hybrid"]) {
    await mode.selectOption(value);
    await term.fill("Kyoto train trip");
    await button(page, "Search").click();
    await expect(page.locator(".row").first()).toContainText("Kyoto", {
      timeout: 10000,
    });
  }
  await button(page, "Exit / switch").click();
  await page.getByLabel("Guest account").selectOption("studio@example.org");
  await expect(status).toContainText("2 indexed · 0 vectors");
  await expect(term).toHaveValue("");
  await term.fill("Kyoto");
  await button(page, "Search").click();
  await expect(page.getByText("No matching messages")).toBeVisible();
  expect(
    await page.evaluate(async () =>
      (await indexedDB.databases()).map((d) => d.name),
    ),
  ).not.toContainEqual(expect.stringMatching(/^normalhuman\.gmail/));
  expect(outbound).toEqual([]);
});

test("a guest can create, apply and remove a label without changing the other account", async ({
  page,
}) => {
  await button(page, "Create label").click();
  await page.getByLabel("Label name").fill("Review");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create label" })
    .click();
  await page.getByLabel("Manage labels").selectOption({ label: "Add Review" });
  await page.reload();
  await folder(page, "Review");
  await expect(heading(page, launch)).toBeVisible();
  await page
    .getByLabel("Manage labels")
    .selectOption({ label: "Remove Review" });
  await expect(page.getByText("This folder is empty")).toBeVisible();
  await button(page, "Exit / switch").click();
  await page.getByLabel("Guest account").selectOption("studio@example.org");
  await expect(heading(page, "Portrait session booking")).toBeVisible();
  await expect(page.locator("nav").getByText("Review")).toHaveCount(0);
});

test("forwarding starts a new guest draft and validates Bcc", async ({
  page,
}) => {
  await button(page, "Forward").click();
  await expect(page.getByLabel("Subject", { exact: true })).toHaveValue(
    "Fwd: " + launch,
  );
  await expect(page.getByLabel("To", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("Message body")).toContainText(
    "Thursday at 10 AM",
  );
  await page.getByLabel("To", { exact: true }).fill("team@example.com");
  const bcc = page.getByLabel("Bcc", { exact: true });
  await bcc.fill("invalid");
  await button(page, "Simulate send").click();
  await expect(bcc).toBeFocused();
  await expect(page.getByRole("alert")).toContainText("Bcc");
  await bcc.fill("copy@example.com");
  await button(page, "Save draft").click();
  await page.reload();
  await folder(page, "Drafts");
  await button(page, /Fwd: Launch/).click();
  await button(page, "Edit draft").click();
  await expect(bcc).toHaveValue("copy@example.com");
  await button(page, "Simulate send").click();
  await expect(page.locator("article")).toContainText("copy@example.com");
  await folder(page, "Inbox");
  await expect(heading(page, launch)).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  test(
    "guest layout and mobile navigation in " + theme + " mode",
    async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.reload();
      await expect(page.locator("html")).toHaveClass(new RegExp(theme));
      const checkWidth = async () => {
        const overflow = await page
          .locator(
            "body,.gmail-grid,.panel,.bar,.reading,.message-list,.search-options,.sidefoot,[role=dialog],.composer",
          )
          .evaluateAll((nodes) =>
            nodes
              .filter((n) => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
              .map((n) => n.className),
          );
        expect(overflow).toEqual([]);
      };
      await expect(page.locator(".index")).toContainText(
        "Keyword search ready",
      );
      for (const width of [1366, 961, 375, 320]) {
        await page.setViewportSize({ width, height: 720 });
        await expect(page.locator(".panel:visible")).toHaveCount(
          width > 960 ? 3 : 1,
        );
        await checkWidth();
        const heights = await page
          .locator(".search-options select,.search-submit")
          .evaluateAll((nodes) => nodes.map((n) => n.clientHeight));
        expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(
          2,
        );
        if (width <= 960) {
          await button(page, "Folders").click();
          await checkWidth();
          await button(page, "Back to inbox").click();
          await button(page, /Launch week/).click();
          await checkWidth();
          await expect(page.locator(".reader .bar")).toHaveCSS(
            "height",
            "63px",
          );
          await button(page, width === 375 ? "Reply" : "Edit draft").click();
          const body = page.getByLabel("Message body");
          if (width === 375) await body.fill("Saved on mobile");
          await expect(body).toContainText("Saved on mobile");
          await checkWidth();
          await button(page, "Close").click();
          await button(page, "Back to list").click();
        }
      }
    },
  );
}

test("guest folder filtering and local answers survive a blocked worker", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Worker", { value: undefined });
  });
  await page.reload();
  await expect(page.locator(".index")).toContainText(
    "Search worker unavailable",
  );
  await page.getByLabel("Search mail").fill("Kyoto");
  await expect(page.locator(".row")).toContainText("Our weekend in Kyoto");
  await guestTool(page, "Ask your inbox");
  await button(page, "Kyoto train").click();
  await expect(page.getByRole("dialog")).toContainText("8:40");
});
