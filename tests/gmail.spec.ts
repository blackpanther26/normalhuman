import { test, expect, type Page } from "@playwright/test";
import PostalMime from "postal-mime";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click({ timeout: 5000 });
const data = {
  rail: [
    "Itinerary",
    "The train departs from the railway station at eight in the morning.",
  ],
  dog: [
    "Veterinary appointment",
    "Your puppy needs a rabies vaccination at the animal hospital.",
  ],
  food: [
    "Dinner plans",
    "The pasta recipe uses basil, fresh tomatoes and olive oil.",
  ],
  old: ["Old receipt", "Your luggage was delivered yesterday."],
};
type Id = keyof typeof data;
const png =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const emailHTML = `<!DOCTYPE html><html><head>
  <style>.brand {color:#174ea6} .unsafe {background-image:url(https://assets.example/hidden.png)}</style>
  </head><body><table width="600" cellpadding="12"><tr><td align="center">
  <img alt="Account logo" src="https://assets.example/logo.png" srcset="https://assets.example/hidden.png 2x">
  <img alt="Embedded" src="cid:icon%40example.org">
  <h2 class="brand">New sign-in on desktop</h2>
  <p class="unsafe" style="background-image:url(https://assets.example/beacon);position:fixed">Review this sign-in.</p>
  <a style="display:inline-block;color:white;background-color:#1a73e8;border-radius:6px;padding:8px 20px" href="https://example.org/review" target="_top" onclick="parent.alert(1)">Review activity</a>
  <a href="javascript:void(0)">Unsafe link</a>
  <form action="https://assets.example/submit"><input></form>
  <iframe src="https://assets.example/embed"></iframe><script>parent.alert(1)</script>
  </td></tr></table></body></html>`;
async function fixture(
  page: Page,
  rich: "inline" | "detached" | "missing" | "" = "",
  html = emailHTML,
) {
  const state = {
    stale: false,
    reads: 0,
    fetches: 0,
    denyRead: false,
    sendFailure: false,
    expired: false,
    removed: false,
    email: "tester@example.com",
    change: false,
    labels: ["INBOX", "UNREAD"],
    sent: [] as { threadId?: string; raw: string }[],
    drafts: [] as string[],
    history: 0,
  };
  page.on("pageerror", (e) => {
    throw e;
  });

  await page.route("https://accounts.google.com/gsi/client*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: `let options;window.google={accounts:{id:{initialize:o=>options=o, renderButton:host=>{
        const button=document.createElement("button");
        button.textContent="Verify test account";
        button.onclick=()=>options.callback({credential:"test-google-id"});
        host.appendChild(button);
      }},oauth2:{initTokenClient:o=>({requestAccessToken:()=>o.callback({scope:o.scope,access_token:"test-only-token",expires_in:3600})}),revoke:(token,done)=>done({successful:true})}}}`,
    }),
  );
  await page.route("https://gmail.googleapis.com/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.split("/me/")[1]!;
    const respond = (json: object, status = 200) =>
      route.fulfill({
        json,
        status,
        headers: { "access-control-allow-origin": "*" },
      });
    if (req.headers().authorization !== "Bearer test-only-token")
      return respond({}, 403);
    if (state.expired) return respond({}, 401);
    if (path === "profile")
      return respond({
        emailAddress: state.email,
        historyId: state.change ? "2" : "1",
      });
    if (path === "labels")
      return respond({
        labels: [{ name: "Project", id: "Label_1", type: "user" }],
      });
    if (path === "history") {
      state.history++;
      if (state.stale) return respond({}, 404);
      return respond({
        historyId: "2",
        history: [{ messages: [{ threadId: "rail" }] }],
      });
    }
    if (path === "threads") {
      const older = url.searchParams.has("pageToken");
      const ids =
        state.email === "other@example.com"
          ? ["old"]
          : older
            ? ["old"]
            : ["rail", "dog", "food"].filter(
                (k) => k !== "rail" || !state.removed,
              );
      return respond({
        threads: ids.map((id) => ({ id })),
        nextPageToken: older ? undefined : "more",
      });
    }
    if (path.endsWith("/modify")) {
      const b = req.postDataJSON();
      if (b.removeLabelIds.includes("UNREAD")) {
        state.reads++;
        if (state.denyRead) return respond({}, 403);
      }
      state.labels = [
        ...state.labels.filter((l) => !b.removeLabelIds.includes(l)),
        ...b.addLabelIds,
      ];
      return respond({});
    }
    if (path === "messages/mrail/attachments/icon")
      return respond({ data: png });
    if (path === "messages/mrail/attachments/body")
      return rich === "missing"
        ? respond({}, 404)
        : respond({ data: Buffer.from(html).toString("base64url") });
    if (path.startsWith("threads/") || path === "drafts/d1") {
      state.fetches++;
      const id = path === "drafts/d1" ? "dog" : (path.split("/")[1] as Id);
      if (id === "rail" && state.removed) return respond({}, 404);
      const [subject, text] = data[id];
      const message = {
        id: "m" + id,
        threadId: id,
        internalDate: "1700000000000",
        labelIds: state.labels,
        payload: {
          mimeType: "multipart/mixed",
          headers: [
            { name: "From", value: "Lee <lee@example.net>" },
            { name: "To", value: state.email },
            { name: "Subject", value: subject },
            { name: "Message-ID", value: "<original@example.net>" },
          ],
          parts: [
            {
              mimeType: "multipart/alternative",
              parts: [
                {
                  mimeType: "text/plain",
                  body: { data: Buffer.from(text!).toString("base64url") },
                },
                ...(rich && id === "rail"
                  ? [
                      {
                        mimeType: "text/html",
                        body:
                          rich === "inline"
                            ? {
                                data: Buffer.from(html).toString("base64url"),
                              }
                            : { attachmentId: "body" },
                      },
                    ]
                  : []),
              ],
            },
            ...(rich && id === "rail"
              ? [
                  {
                    mimeType: "image/png",
                    filename: "icon.png",
                    headers: [
                      { name: "Content-ID", value: "<icon@example.org>" },
                    ],
                    body: { attachmentId: "icon", size: 68 },
                  },
                ]
              : []),
          ],
        },
      };
      return respond(
        path === "drafts/d1"
          ? { message }
          : { id, historyId: state.labels.join("-"), messages: [message] },
      );
    }
    if (path === "messages/send" || path === "drafts/send") {
      if (state.sendFailure) return respond({}, 503);
      state.sent.push(
        path === "messages/send"
          ? req.postDataJSON()
          : req.postDataJSON().message,
      );
      return respond({ id: "sent1" });
    }
    if (path === "drafts" && req.method() === "GET")
      return respond({ drafts: [{ id: "d1" }] });
    if (path === "drafts") {
      state.drafts.push(req.postDataJSON().message.raw);
      return respond({ id: "d1" });
    }
    return respond({}, 404);
  });
  await page.goto("/");
  await click(page, "Connect Gmail");
  await expect(page.locator(".list .row").first()).toBeVisible();
  return state;
}
test("GIS mock, real browser MiniLM embeddings, Orama and persisted vectors", async ({
  page,
}) => {
  test.setTimeout(100000);
  const state = await fixture(page);
  const search = page.getByLabel("Search mail");
  await expect(page.locator(".index")).toContainText("3 indexed");
  await search.fill("basil");
  await click(page, "Search");
  await expect(page.locator(".list .row")).toHaveCount(1);
  await click(page, "Enable semantic search");
  await expect(page.locator(".index")).toContainText("3 vectors", {
    timeout: 40000,
  });
  await page.getByLabel("Search mode").selectOption("vector");
  await search.fill("canine immunization clinic");
  await click(page, "Search");
  await expect(page.locator(".list .row").first()).toContainText(
    "Veterinary appointment",
    { timeout: 10000 },
  );
  await page.getByLabel("Search mode").selectOption("hybrid");
  await search.fill("railway timetable");
  await click(page, "Search");
  await expect(page.locator(".list .row").first()).toContainText("Itinerary");
  await click(page, "Index older mail");
  await expect(page.locator(".index")).toContainText("4 vectors", {
    timeout: 10000,
  });
  await page.reload();
  await expect(page.locator(".index")).toContainText("4 vectors");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "test-only-token",
  );
  state.removed = true;
  state.change = true;
  await click(page, "Refresh Gmail");
  await expect.poll(() => state.history).toBeGreaterThan(0);
  await expect(page.locator(".index")).toContainText("3 indexed");
  await click(page, "Sign out / switch");
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await indexedDB.databases()).map((d) => d.name),
      ),
    )
    .not.toContain("normalhuman.gmail.tester@example.com");
});
test("mocked Gmail reply, threading, attachment, forward and draft", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.locator(".list .row").first().click();
  await expect(page.getByRole("button", { name: "Mark unread" })).toBeVisible();
  await expect.poll(() => state.reads).toBe(1);
  await click(page, "Reply");
  await expect(page.getByLabel("To", { exact: true })).toHaveValue(
    "lee@example.net",
  );
  await page.getByLabel("Message body").fill("Yes, thank you!");
  await page.getByLabel("Attach files").setInputFiles({
    name: "hello.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("example"),
  });
  page.once("dialog", (d) => d.dismiss());
  await click(page, "Send via Gmail");
  expect(state.sent).toHaveLength(0);
  page.once("dialog", (d) => d.accept());
  await click(page, "Send via Gmail");
  await expect(page.getByText("Gmail accepted the message.")).toBeVisible();
  expect(state.sent[0]?.threadId).toBe("rail");
  const sent = await PostalMime.parse(
    Buffer.from(state.sent[0]!.raw, "base64url"),
  );
  expect(sent.inReplyTo).toBe("<original@example.net>");
  expect(sent.attachments[0]?.filename).toBe("hello.txt");
  expect(sent.text).toContain("Yes, thank you!");
  await page.locator(".list .row").first().click();
  await click(page, "Forward");
  await page.getByLabel("To", { exact: true }).fill("pat@example.net");
  await click(page, "Save draft");
  await expect(page.getByText("Saved in Gmail Drafts.")).toBeVisible();
  expect(state.drafts).toHaveLength(1);
  await page.locator(".list .row").first().click();
  await click(page, "Edit draft");
  await expect(page.getByLabel("Subject", { exact: true })).toHaveValue(
    "Veterinary appointment",
  );
});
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
      body: 'window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>o.callback({error:"access_denied"})})}}}',
    }),
  );
  await page.goto("/");
  await click(page, "Connect Gmail");
  await expect(page.getByText(/Google sign-in did not complete/)).toBeVisible();
  expect(requests).toBe(0);
});
test("blocked model does not block keywords and stale history clears older rows", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.route("**/models/**", (r) => r.abort());
  await click(page, "Index older mail");
  await expect(page.locator(".index")).toContainText("4 indexed");
  await click(page, "Enable semantic search");
  await expect(page.locator(".index")).toContainText("Model unavailable");
  await page.getByLabel("Search mail").fill("luggage");
  await click(page, "Search");
  await expect(page.locator(".list .row")).toContainText("Old receipt");
  state.stale = true;
  await click(page, "Refresh Gmail");
  await expect(page.locator(".index")).toContainText("3 indexed");
});
test("mobile Gmail mock and failed send keep the draft editable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  const state = await fixture(page);
  await page.locator(".list .row").first().click();
  await expect(page.locator(".reader article")).toContainText("train departs");
  await click(page, "Back to list");
  await click(page, "Compose");
  await page.getByLabel("To", { exact: true }).fill("friend@example.net");
  await page.getByLabel("Subject", { exact: true }).fill("A note");
  await page.getByLabel("Message body").fill("Still here");
  state.sendFailure = true;
  page.once("dialog", (d) => d.accept());
  await click(page, "Send via Gmail");
  await expect(page.getByText(/Delivery unconfirmed/)).toBeVisible();
  await expect(page.getByLabel("Message body")).toHaveText("Still here");
  expect(state.sent).toHaveLength(0);
  expect(
    await page
      .getByRole("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
});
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
    expect(req.headers().authorization).toBe("Bearer test-google-id");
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
  ).toBeDisabled();
  await click(page, "Cancel");
  expect(calls).toHaveLength(0);
  await click(page, "Summarize");
  await click(page, "Verify test account");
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
  expect(calls[4]?.prompt).toBe("What ingredients?");
  expect(state.sent).toEqual([]);
  expect(state.drafts).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "test-google-id",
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
  await click(page, "Verify test account");
  await click(page, "Send to Cloudflare");
  await expect(page.getByRole("alert")).toContainText("Verify");
  await click(page, "Verify test account");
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
  expect(html).not.toContain("tester@example.com");
});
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
test("opening cached mail clears unread once, skips global busy UI and keeps manual unread", async ({
  page,
}) => {
  const state = await fixture(page);
  await expect(page.locator(".index")).toContainText("3 indexed");
  const first = page.locator(".list .row").first();
  const dot = first.locator(".dot");
  await expect(dot).toBeVisible();
  const count = state.fetches;
  await page.evaluate(() => {
    const banner = new MutationObserver(() => {
      if (
        document
          .querySelector(".notice")
          ?.textContent?.includes("Contacting Gmail")
      )
        document.body.dataset.banner = "yes";
    });
    banner.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await first.click();
  await expect(page.locator(".reader article")).toContainText("train departs");
  await expect(dot).toHaveCount(0);
  await expect.poll(() => state.reads).toBe(1);
  await first.click();
  await expect(page.getByRole("button", { name: "Mark unread" })).toBeVisible();
  expect(state.reads).toBe(1);
  expect(state.fetches).toBe(count);
  expect(await page.locator("body").getAttribute("data-banner")).toBeNull();
  await click(page, "Mark unread");
  await expect(dot).toBeVisible();
  await click(page, "Mark read");
  await expect(dot).toHaveCount(0);
  await expect.poll(() => state.reads).toBe(2);
  await click(page, "Reply");
  const to = page.getByLabel("To", { exact: true });
  await to.focus();
  for (const field of ["To", "Cc", "Bcc", "Subject"]) {
    const input = page.getByLabel(field, { exact: true });
    await input.focus();
    const spacing = await input.evaluate((el) => {
      const st = getComputedStyle(el);
      return (
        Math.min(parseFloat(st.paddingLeft), parseFloat(st.paddingRight)) +
        parseFloat(st.outlineOffset)
      );
    });
    expect(spacing).toBeGreaterThanOrEqual(8);
  }
  await to.focus();
  if (process.env.CAPTURE)
    await page
      .getByRole("dialog")
      .screenshot({ path: "../work/new-reply.png" });
});
test("auto-read rolls back in local results and inbox if Gmail refuses", async ({
  page,
}) => {
  const state = await fixture(page);
  state.denyRead = true;
  await expect(page.locator(".index")).toContainText("3 indexed");
  await page.getByLabel("Search mail").fill("railway");
  await click(page, "Search");
  const first = page.locator(".list .row").first();
  await expect(first).toContainText("Itinerary");
  await first.click();
  await expect(page.locator(".gmail").getByRole("alert")).toContainText(
    "couldn’t mark",
  );
  await expect(first.locator(".dot")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark read" })).toBeVisible();
  state.denyRead = false;
  await first.click();
  await expect(first.locator(".dot")).toHaveCount(0);
  await expect.poll(() => state.reads).toBe(2);
  await click(page, "Inbox");
  await expect(page.locator(".list .row").first()).toContainText("Itinerary");
  await expect(page.locator(".list .row").first().locator(".dot")).toHaveCount(
    0,
  );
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

const newsletter = `<table width="600" bgcolor="#ffffff" cellpadding="12">
<tr><td style="background:white;color:#1b1b1b">
<img width="500" alt="Railway map" src="http://assets.example/absent" srcset="//assets.example/map 2x">
<h2 style="color:#202020">Your journey is coming up</h2>
<p>Your train leaves at 8 AM. Arrive 15 minutes before departure.</p>
<a href="https://example.org/timetable" style="background:#3452b2;color:white;display:inline-block;padding:10px 18px;border-radius:6px">View timetable</a>
<p><img data-src="https://assets.example/train" alt="Train">
<picture><source srcset="https://assets.example/ticket 1x"><img alt="Ticket"></picture>
<img src="cid:%3CICON%40EXAMPLE.ORG%3E" alt="Embedded"></p>
</td></tr></table>`;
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

test("mailbox spacing, focus and scrolling on desktop, narrow and short screens", async ({
  page,
}) => {
  test.setTimeout(65000);
  await fixture(page, "inline", newsletter);
  const snap = async (name: string) => {
    if (process.env.CAPTURE)
      await page.screenshot({ path: "../work/layout-" + name + ".png" });
  };
  const noOverflow = async (selector: string) => {
    const overflow = await page
      .locator(selector)
      .evaluateAll((nodes) =>
        nodes
          .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
          .map(
            (el) =>
              el.className + " " + el.clientWidth + " vs " + el.scrollWidth,
          ),
      );
    expect(overflow).toEqual([]);
  };
  const rows = page.locator(".list .row");
  await rows.first().click();
  await expect(
    page.getByRole("button", { name: "Show images", exact: true }),
  ).toBeVisible();
  const index = await page.locator(".index").boundingBox();
  const first = await rows.first().boundingBox();
  expect(first!.y - index!.y - index!.height).toBeGreaterThanOrEqual(9);
  await snap("inbox");
  await rows.last().click();
  const last = await rows.last().boundingBox();
  const load = await page
    .getByRole("button", { name: "Load more" })
    .boundingBox();
  expect(load!.y - last!.y - last!.height).toBeGreaterThanOrEqual(12);
  await click(page, "Reply");
  await page.getByLabel("Cc", { exact: true }).focus();
  await page.getByRole("dialog").evaluate(async (el) => {
    await Promise.all(
      el.getAnimations().map((animation) => animation.finished),
    );
  });
  const fields = page.locator(".compose-addresses input");
  const gaps = await fields.evaluateAll((list) =>
    list
      .slice(1)
      .map(
        (el, i) =>
          el.getBoundingClientRect().top -
          list[i]!.getBoundingClientRect().bottom,
      ),
  );
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(8);
  await expect(page.locator(".compose-addresses label").first()).toHaveCSS(
    "border-bottom-width",
    "0px",
  );
  await snap("reply");
  await page.getByLabel("Attach files").setInputFiles({
    name: "document".repeat(23) + ".txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Example"),
  });
  for (const width of [1024, 375, 320]) {
    await page.setViewportSize({ width, height: 720 });
    const dialog = await page.getByRole("dialog").boundingBox();
    expect(dialog!.x).toBeGreaterThanOrEqual(0);
    expect(dialog!.x + dialog!.width).toBeLessThanOrEqual(width);
    expect(dialog!.y).toBeGreaterThanOrEqual(0);
    expect(dialog!.y + dialog!.height).toBeLessThanOrEqual(720);
    await noOverflow(
      '[role="dialog"],.composer,.compose-addresses,.compose-body,.tools',
    );
    if (width === 375) await snap("mobile-reply");
  }
  page.once("dialog", (d) => d.accept());
  await click(page, "Close");
  await page.setViewportSize({ width: 1366, height: 860 });
  await click(page, "Toggle theme");
  await snap("dark");
  await page.route("**/users/me/labels", (r) =>
    r.fulfill({
      json: {
        labels: Array.from({ length: 40 }, (_, i) => ({
          name: "Folder " + i + " with a long descriptive title",
          id: "F" + i,
          type: "user",
        })),
      },
    }),
  );
  await page.reload();
  await expect(page.locator(".sidebar nav button")).toHaveCount(46);
  await rows.last().click();
  const bounds = await page.locator(".sidebar nav").boundingBox();
  const footer = await page.locator(".sidefoot").boundingBox();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(footer!.y + 1);
  for (const [width, height] of [
    [1024, 640],
    [962, 550],
    [375, 740],
    [320, 640],
    [720, 320],
  ] as const) {
    await page.setViewportSize({ width, height });
    await noOverflow(
      "body,.gmail-grid,.reader,.reader .bar,.reading,.list,.sidebar,.message-list,.search-options",
    );
    if (width > 960) continue;
    await click(page, "Back to list");
    await noOverflow("body,.list,.list .bar,.search-options,.message-list");
    if (width === 375) await snap("mobile");
    await click(page, "Folders");
    await noOverflow("body,.sidebar,.sidebar nav,.sidefoot");
    await click(page, "Back to inbox");
    await rows.first().click();
    await expect(page.getByRole("button", { name: "Reply" })).toBeVisible();
  }
});
