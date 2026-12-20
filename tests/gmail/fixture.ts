import { expect, type Page } from "@playwright/test";
export const click = (p: Page, name: string) =>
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
export const png =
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
export async function fixture(
  page: Page,
  rich: "inline" | "detached" | "missing" | "" = "",
  html = emailHTML,
) {
  const state = {
    exchanges: 0,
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
      body: `window.google={accounts:{oauth2:{
        initCodeClient:o=>({requestCode:()=>{
          if(o.ux_mode!=="popup" || o.scope!=="openid email https://www.googleapis.com/auth/gmail.modify" || o.include_granted_scopes!==false) throw Error("Unexpected Google scopes");
          o.callback({code:"mock-login-code"});
        }}),revoke:(token,done)=>done({successful:true})}}}`,
    }),
  );
  await page.route("**/api/session/", async (route) => {
    state.exchanges++;
    const req = route.request();
    expect(req.postDataJSON()).toEqual({ code: "mock-login-code" });
    expect(req.headers()["x-requested-with"]).toBe("XmlHttpRequest");
    return route.fulfill({
      json: {
        token: "test-only-token",
        email: state.email,
        proof: "test-ai-session-" + state.exchanges,
        until: await page.evaluate(() => Date.now() + 3600000),
      },
    });
  });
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
