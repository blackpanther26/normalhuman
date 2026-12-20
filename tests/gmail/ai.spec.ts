import { test, expect } from "@playwright/test";
import { fixture, click } from "./fixture";
test("Cloudflare preview, redaction and consent for all five actions with mocked Gmail", async ({
  page,
}) => {
  const calls: {
    task: string;
    context: string;
    prompt: string;
    account: string;
    consent: boolean;
  }[] = [];
  await page.route("**/api/write/", async (route) => {
    const req = route.request();
    expect(req.headers().authorization).toBe("Bearer test-ai-session-1");
    expect(req.postData()).not.toContain("test-only-token");
    expect(req.postData()).not.toContain("lee@example.net");
    expect(req.postData()).not.toContain("secret attachment");
    const data = req.postDataJSON();
    calls.push(data);
    return route.fulfill({ json: { text: "<b>AI " + data.task + "</b>" } });
  });
  const state = await fixture(page);
  const submit = async (task: string) => {
    const count = calls.length;
    await click(page, "Send to Cloudflare");
    await expect(
      page.locator(".answer").filter({ hasText: "<b>AI " + task + "</b>" }),
    ).toBeVisible();
    await expect(page.locator(".answer b")).toHaveCount(0);
    expect(calls).toHaveLength(count + 1);
    expect(calls.at(-1)).toMatchObject({
      task,
      consent: true,
      account: state.email,
    });
  };
  await page.locator(".list .row").first().click();
  await click(page, "Summarize");
  await expect(
    page.getByRole("button", { name: "Send to Cloudflare" }),
  ).toBeEnabled();
  await click(page, "Cancel");
  expect(calls).toHaveLength(0);
  await click(page, "Summarize");
  await expect(page.getByLabel("Email excerpts")).toHaveValue(/railway/);
  await page.getByLabel("Email excerpts").fill("Approved sample only");
  expect(calls).toHaveLength(0);
  await submit("summary");
  expect(calls[0]?.context).toBe("Approved sample only");
  await click(page, "Reply");
  await page.getByLabel("Writing instructions").fill("Accept the invitation");
  await page.getByLabel("Attach files").setInputFiles({
    name: "private.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("secret attachment"),
  });
  await click(page, "Suggest reply");
  await submit("reply");
  expect(calls[1]?.context).toContain("railway");
  await expect(page.getByLabel("Message body")).toHaveText("");
  await click(page, "Insert suggestion");
  await expect(page.getByLabel("Message body")).toContainText(
    "<b>AI reply</b>",
  );
  await page.getByLabel("Message body").press("Control+j");
  await submit("complete");
  expect(calls[2]?.context).not.toContain("railway");
  page.once("dialog", (d) => d.accept());
  await click(page, "Close");
  await click(page, "Compose");
  await page.getByLabel("Writing instructions").fill("Write a note");
  await click(page, "Suggest draft");
  await submit("draft");
  expect(calls[3]?.context).toBe("");
  page.once("dialog", (d) => d.accept());
  await click(page, "Close");
  await page.getByLabel("Search mail").fill("basil");
  await click(page, "Search");
  await page
    .getByPlaceholder("Ask about these results")
    .fill("What ingredients?");
  expect(calls).toHaveLength(4);
  await click(page, "Ask inbox");
  await submit("ask");
  expect(calls[4]?.context).toContain("tomatoes");
  expect(calls[4]?.context).not.toContain("railway");
  expect(state.exchanges).toBe(1);
  expect(calls[4]?.prompt).toBe("What ingredients?");
  expect(state.sent).toEqual([]);
  expect(state.drafts).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "test-ai-session-1",
  );
});
test("Cloudflare fallback on expired identity and quota preserves draft on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  let attempts = 0;
  await page.route("**/api/write/", (r) =>
    r.fulfill({ status: ++attempts === 1 ? 401 : 429, body: "" }),
  );
  const state = await fixture(page);
  await click(page, "Compose");
  await page.getByLabel("Message body").fill("My edit");
  await click(page, "Autocomplete");
  await expect(
    page
      .getByRole("dialog")
      .last()
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).resolves.toBe(true);
  await click(page, "Send to Cloudflare");
  await expect(page.getByRole("alert")).toContainText(/expired/i);
  await click(page, "Send to Cloudflare");
  await expect(page.getByRole("alert")).toContainText("limit reached");
  await click(page, "Use local rules");
  await expect(page.getByRole("dialog")).toContainText("Local rules");
  await expect(page.getByLabel("Message body")).toHaveText("My edit");
  expect(attempts).toBe(2);
  expect(state.sent).toEqual([]);
});
test("server accepts a same-origin request up to authentication and never renders secrets", async ({
  request,
  baseURL,
}) => {
  const res = await request.post("/api/write/", {
    headers: { Origin: new URL(baseURL!).origin },
    data: {},
  });
  expect(res.status()).toBe(401);
  const foreign = await request.post("/api/write/", {
    headers: { Origin: "https://other.example" },
    data: {},
  });
  expect(foreign.status()).toBe(403);
  const html = await (await request.get("/")).text();
  expect(html).not.toContain("mock-only");
  expect(html).not.toContain("mock-google-secret");
  expect(html).not.toContain("tester@example.com");
});

test("the AI session survives a reload and follows the selected Gmail account", async ({
  page,
}) => {
  const state = await fixture(page);
  const calls: string[] = [];
  await page.route("**/api/write/", (r) => {
    const req = r.request();
    expect(req.headers().authorization).toBe(
      "Bearer test-ai-session-" + state.exchanges,
    );
    calls.push(req.postDataJSON().account);
    return r.fulfill({ json: { text: "Mock summary" } });
  });
  async function summarize() {
    await page.locator(".list .row").first().click();
    await click(page, "Summarize");
    await click(page, "Send to Cloudflare");
    await expect(page.locator(".reader .answer")).toContainText("Mock summary");
  }
  const storage = await page.evaluate(() =>
    JSON.stringify([sessionStorage, localStorage]),
  );
  expect(storage).not.toContain("test-ai-session");
  await page.reload();
  await summarize();
  expect(state.exchanges).toBe(1);
  await click(page, "Sign out / switch");
  state.email = "other@example.com";
  await click(page, "Connect Gmail");
  await summarize();
  expect(state.exchanges).toBe(2);
  expect(calls).toEqual(["tester@example.com", "other@example.com"]);
});

test("a rejected request explains the mismatch without another login or automatic retry", async ({
  page,
}) => {
  const state = await fixture(page);
  let calls = 0;
  await page.route("**/api/write/", (r) => {
    calls++;
    return r.fulfill({ status: 403, body: "" });
  });
  await page.locator(".list .row").first().click();
  await click(page, "Summarize");
  await click(page, "Send to Cloudflare");
  await expect(page.getByRole("alert")).toContainText("doesn’t match");
  await click(page, "Use local rules");
  expect(state.exchanges).toBe(1);
  expect(calls).toBe(1);
});
