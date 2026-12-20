import { test, expect } from "@playwright/test";
import { fixture, click } from "./fixture";
test("mocked 401, reconnect, paged inbox, labels and account isolation", async ({
  page,
}) => {
  const state = await fixture(page);
  await click(page, "Load more");
  await expect(page.locator(".list .row")).toHaveCount(4);
  await page.locator(".list .row").first().click();
  await page.getByLabel("Manage labels").selectOption("Label_1");
  await expect.poll(() => state.labels).toContain("Label_1");
  await click(page, "Archive");
  await expect.poll(() => state.labels).not.toContain("INBOX");
  await expect(page.locator(".reader article")).toHaveCount(0);
  state.expired = true;
  await click(page, "Refresh Gmail");
  await expect(page.getByRole("button", { name: "Reconnect" })).toBeVisible();
  state.expired = false;
  await click(page, "Reconnect");
  await expect(page.locator(".list .row").first()).toBeVisible();
  await click(page, "Sign out / switch");
  state.email = "other@example.com";
  await click(page, "Connect Gmail");
  await expect(page.locator(".index")).toContainText("1 indexed");
  await expect(page.locator(".list")).not.toContainText("Itinerary");
  page.once("dialog", (d) => d.accept());
  await click(page, "Disconnect Google");
  await expect(page.getByText("Access revoked.")).toBeVisible();
});
test("denied GIS request never opens Gmail", async ({ page }) => {
  let requests = 0;
  await page.route("https://gmail.googleapis.com/**", (route) => {
    requests++;
    return route.abort();
  });
  await page.route("https://accounts.google.com/gsi/client*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: 'window.google={accounts:{oauth2:{initCodeClient:o=>({requestCode:()=>o.callback({error:"access_denied"})})}}}',
    }),
  );
  await page.goto("/");
  await click(page, "Connect Gmail");
  await expect(page.getByText(/Google sign-in did not complete/)).toBeVisible();
  expect(requests).toBe(0);
});
test("reload verifies saved session without another OAuth popup, sign-out clears it", async ({
  page,
}) => {
  await fixture(page);
  const snapshot = await page.evaluate(() => [
    JSON.stringify(localStorage),
    JSON.stringify(sessionStorage),
  ]);
  expect(snapshot.join("")).not.toContain("test-only-token");
  expect(snapshot[1]).toContain("normalhuman.gmail.session");
  await page.route("https://accounts.google.com/gsi/client*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: "window.google=undefined",
    }),
  );
  await page.reload();
  await expect(page.locator(".list .row").first()).toBeVisible();
  await click(page, "Sign out / switch");
  await expect(
    page.getByRole("button", { name: "Connect Gmail" }),
  ).toBeEnabled();
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain("normalhuman.gmail.session");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Connect Gmail" }),
  ).toBeVisible();
  await expect(page.locator(".list .row")).toHaveCount(0);
});
test("revoked session on reload never exposes cached mail and allows reauthorization", async ({
  page,
}) => {
  const state = await fixture(page);
  state.expired = true;
  await page.reload();
  await expect(page.getByRole("button", { name: "Reconnect" })).toBeVisible();
  await expect(page.locator(".list .row")).toHaveCount(0);
  expect(
    await page.evaluate(() => JSON.stringify(sessionStorage)),
  ).not.toContain("normalhuman.gmail.session");
  state.expired = false;
  await click(page, "Reconnect");
  await expect(page.locator(".list .row").first()).toBeVisible();
});
test("expired or damaged sessions fail closed on reload", async ({ page }) => {
  await fixture(page);
  await page.clock.setFixedTime(new Date(Date.now() + 3700000));
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Connect Gmail" }),
  ).toBeVisible();
  await click(page, "Connect Gmail");
  await expect(page.locator(".list .row").first()).toBeVisible();
  await page.evaluate(() =>
    sessionStorage.setItem("normalhuman.gmail.session.v1", "invalid"),
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Connect Gmail" }),
  ).toBeVisible();
});

test("incomplete Google script and incomplete Gmail profile each show a recoverable error", async ({
  page,
}) => {
  await page.route("https://accounts.google.com/gsi/client*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: "window.google=undefined",
    }),
  );
  await page.goto("/");
  await click(page, "Connect Gmail");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "unavailable",
  );
  await page.route("https://accounts.google.com/gsi/client*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: `window.google={accounts:{oauth2:{initCodeClient:o=>({requestCode:()=>o.callback({code:"stub"})})}}}`,
    }),
  );
  await page.route("**/api/session/", (r) =>
    r.fulfill({
      json: {
        token: "test",
        email: "test@example.com",
        proof: "test-session",
        until: Date.now() + 3600000,
      },
    }),
  );
  await page.route("https://gmail.googleapis.com/**", (r) =>
    r.fulfill({ json: {} }),
  );
  await page.reload();
  await click(page, "Connect Gmail");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Could not verify",
  );
  await expect(
    page.getByRole("button", { name: "Connect Gmail" }),
  ).toBeEnabled();
  await expect(page.locator(".gmail")).toHaveCount(0);
});

test("signing out in one tab locks the other tab and clears its saved login", async ({
  page,
  context,
}) => {
  await fixture(page);
  const other = await context.newPage();
  await fixture(other);
  await click(page, "Sign out / switch");
  await expect(other.getByText("Signed out in another tab.")).toBeVisible();
  await expect(other.locator(".gmail")).toHaveCount(0);
  await other.reload();
  await expect(
    other.getByRole("button", { name: "Connect Gmail" }),
  ).toBeVisible();
  await expect(other.locator(".list .row")).toHaveCount(0);
});

test("Google identity and Gmail profile must match before opening the mailbox", async ({
  page,
}) => {
  const state = await fixture(page);
  await click(page, "Sign out / switch");
  await page.route("**/api/session/", (r) =>
    r.fulfill({
      json: {
        token: "test-only-token",
        email: "different@example.com",
        proof: "different",
        until: Date.now() + 3600000,
      },
    }),
  );
  await click(page, "Connect Gmail");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "same account",
  );
  await expect(page.locator(".gmail")).toHaveCount(0);
  expect(state.sent).toHaveLength(0);
});
