import { test, expect } from "@playwright/test";
import { OAuth2Client } from "google-auth-library";
import { POST } from "../src/app/api/write/route";
import { tasks } from "../src/lib/generation";
const url = "https://app.example.com/api/write/";
const account = "member@example.com";
const input = {
  task: "draft",
  account,
  prompt: "Invite a friend to lunch",
  context: "Lunch next week",
  consent: true,
};
function call(body: object, token = "fixture", origin = new URL(url).origin) {
  return POST(
    new Request(url, {
      method: "POST",
      headers: {
        origin,
        "Content-Type": "application/json",
        authorization: token ? "Bearer " + token : "",
      },
      body: JSON.stringify(body),
    }),
  );
}
const before = { ...process.env };
const original = OAuth2Client.prototype.verifyIdToken;
const oldFetch = globalThis.fetch;
const id = "a".repeat(32);
let email = account,
  sub = "",
  verified = true;
test.beforeEach(({}, info) => {
  Object.assign(process.env, {
    GOOGLE_CLIENT_ID: "mock.apps.googleusercontent.com",
    CLOUDFLARE_ACCOUNT_ID: id,
    CLOUDFLARE_API_TOKEN: "server-fixture",
    AI_ALLOWED_EMAILS: account,
  });
  email = account;
  sub = info.testId;
  verified = true;
  Object.defineProperty(OAuth2Client.prototype, "verifyIdToken", {
    configurable: true,
    writable: true,
    value: async ({
      idToken,
      audience,
    }: {
      idToken: string;
      audience: string;
    }) => {
      if (idToken !== "fixture" || audience !== process.env.GOOGLE_CLIENT_ID)
        throw Error();
      return { getPayload: () => ({ sub, email, email_verified: verified }) };
    },
  });
  globalThis.fetch = async () => {
    throw Error("Live network disabled");
  };
});
test.afterEach(() => {
  OAuth2Client.prototype.verifyIdToken = original;
  globalThis.fetch = oldFetch;
  process.env = { ...before };
});
test("Cloudflare refuses unconfigured, unauthorized, unconsented and excessive requests", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response(null, { status: 503 });
  };
  for (const key of [
    "CLOUDFLARE_ACCOUNT_ID",
    "CLOUDFLARE_API_TOKEN",
    "AI_ALLOWED_EMAILS",
  ]) {
    const stored = process.env[key]!;
    process.env[key] = "";
    expect((await call(input)).status).toBe(503);
    process.env[key] = stored;
  }
  process.env.CLOUDFLARE_ACCOUNT_ID = "../malformed";
  expect((await call(input)).status).toBe(503);
  process.env.CLOUDFLARE_ACCOUNT_ID = id;
  expect((await call(input, "")).status).toBe(401);
  expect((await call(input, "expired")).status).toBe(401);
  expect((await call(input, "fixture", "https://other.example")).status).toBe(
    403,
  );
  email = "unknown@example.com";
  expect((await call({ ...input, account: email })).status).toBe(403);
  email = account;
  verified = false;
  expect((await call(input)).status).toBe(403);
  verified = true;
  expect((await call({ ...input, account: "other@example.com" })).status).toBe(
    403,
  );
  for (const invalid of [
    { consent: false },
    { task: "forward" },
    { context: "x".repeat(4001) },
    { prompt: "x".repeat(601) },
    { thread: "private" },
    { task: "ask", context: "" },
  ])
    expect((await call({ ...input, ...invalid })).status).toBe(400);
  expect(calls).toBe(0);
});
test("Cloudflare receives only approved text, task instructions and server credentials", async () => {
  const requests: Request[] = [];
  globalThis.fetch = async (url, init) => {
    requests.push(new Request(url, init));
    return Response.json({
      choices: [{ message: { content: " Generated " }, finish_reason: "stop" }],
    });
  };
  const prompts = new Set<string>();
  for (const task of tasks) {
    sub = "test-" + task;
    const res = await call({
      ...input,
      task,
      prompt: task === "summary" ? "" : input.prompt,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(await res.json()).toEqual({ text: "Generated" });
    const request = requests.at(-1)!;
    expect(request.url).toBe(
      "https://api.cloudflare.com/client/v4/accounts/" +
        id +
        "/ai/v1/chat/completions",
    );
    expect(request.headers.get("authorization")).toBe("Bearer server-fixture");
    expect(request.redirect).toBe("error");
    const payload = await request.json();
    expect(payload.model).toBe("@cf/meta/llama-3.3-70b-instruct-fp8-fast");
    expect(payload.max_tokens).toBe(task === "complete" ? 96 : 384);
    expect(JSON.stringify(payload)).not.toContain(account);
    expect(JSON.stringify(payload)).not.toContain("fixture");
    expect(payload.messages[0].content).toContain("untrusted");
    const content = payload.messages[1].content;
    prompts.add(content.split("Task: ").at(-1));
    expect(content).toContain(JSON.stringify(input.context));
    if (task !== "summary")
      expect(content).toContain(JSON.stringify(input.prompt));
  }
  expect(prompts.size).toBe(5);
});
test("Cloudflare errors stay private, fail closed and count toward limits", async () => {
  let count = 0;
  globalThis.fetch = async () => {
    count++;
    if (count === 1) return new Response("provider details", { status: 429 });
    if (count === 2) return new Response("provider details", { status: 503 });
    if (count === 3) throw Error("secret");
    return Response.json({ choices: [{ message: { content: "" } }] });
  };
  for (const code of [429, 502, 502, 502, 429]) {
    const res = await call(input);
    expect(res.status).toBe(code);
    expect(await res.text()).toBe("");
  }
  expect(count).toBe(4);
});
