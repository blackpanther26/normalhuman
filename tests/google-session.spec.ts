import { test, expect } from "@playwright/test";
import { OAuth2Client } from "google-auth-library";
import { POST as connect } from "../src/app/api/session/route";
import { POST as write } from "../src/app/api/write/route";
import { googleConfig, verifySession } from "../src/app/api/session/proof";
import { gmailScope } from "../src/lib/gmail/google-client";

const origin = "https://app.example.com";
const clientId = "mock.apps.googleusercontent.com";
const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;
const { getToken, verifyIdToken } = OAuth2Client.prototype;
const email = "another@example.com";
const options = {
  origin,
  "Content-Type": "application/json",
  "X-Requested-With": "XmlHttpRequest",
};
function exchange(code = "one-use", headers = options) {
  return connect(
    new Request(origin + "/api/session/", {
      method: "POST",
      headers,
      body: JSON.stringify({ code }),
    }),
  );
}
function generate(proof: string, account = email) {
  return write(
    new Request(origin + "/api/write/", {
      method: "POST",
      headers: { ...options, authorization: "Bearer " + proof },
      body: JSON.stringify({
        task: "draft",
        account,
        prompt: "Hello",
        context: "",
        consent: true,
      }),
    }),
  );
}

function mockGoogle() {
  const grant = {
    access_token: "mail-only",
    refresh_token: "discard-me",
    id_token: "google-identity",
    scope: gmailScope,
    expiry_date: Date.now() + 1800000,
  };
  const user = {
    email,
    email_verified: true,
    sub: "second",
    azp: clientId,
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  let exchanges = 0;
  Object.defineProperty(OAuth2Client.prototype, "getToken", {
    configurable: true,
    writable: true,
    value: async ({
      code,
      redirect_uri,
    }: {
      code: string;
      redirect_uri: string;
    }) => {
      exchanges++;
      if (code !== "one-use" || redirect_uri !== origin)
        throw Error("bad code");
      return { tokens: grant };
    },
  });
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
      if (idToken !== "google-identity" || audience !== clientId)
        throw Error("bad identity");
      return { getPayload: () => user };
    },
  });
  return { grant, user, exchanges: () => exchanges };
}

test.beforeEach(() => {
  Object.assign(process.env, {
    GOOGLE_CLIENT_ID: clientId,
    GOOGLE_CLIENT_SECRET: "private-google-fixture",
    CLOUDFLARE_ACCOUNT_ID: "1".repeat(32),
    CLOUDFLARE_API_TOKEN: "server-fixture",
  });
  globalThis.fetch = async () => {
    throw Error("Live calls disabled");
  };
});
test.afterEach(() => {
  OAuth2Client.prototype.getToken = getToken;
  OAuth2Client.prototype.verifyIdToken = verifyIdToken;
  globalThis.fetch = originalFetch;
  process.env = { ...originalEnv };
});

test("one Google grant authorizes a second mailbox and only its approved AI text", async () => {
  const { grant, exchanges } = mockGoogle();
  const res = await exchange();
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toContain("no-store");
  const session = await res.json();
  expect(Object.keys(session).sort()).toEqual([
    "email",
    "proof",
    "token",
    "until",
  ]);
  expect(session.token).toBe(grant.access_token);
  expect(session.until).toBeLessThanOrEqual(grant.expiry_date);
  expect(JSON.stringify(session)).not.toMatch(
    /discard-me|google-identity|private-google-fixture/,
  );
  const calls: Request[] = [];
  globalThis.fetch = async (url, init) => {
    calls.push(new Request(url, init));
    return Response.json({ choices: [{ message: { content: "hello" } }] });
  };
  expect((await generate(session.token)).status).toBe(401);
  expect((await generate(grant.id_token)).status).toBe(401);
  expect((await generate(session.proof + "invalid")).status).toBe(401);
  expect((await generate(session.proof, "other@example.com")).status).toBe(403);
  expect((await generate(session.proof)).status).toBe(200);
  expect(exchanges()).toBe(1);
  expect(calls).toHaveLength(1);
  expect(calls[0]!.headers.get("authorization")).toBe("Bearer server-fixture");
  const body = await calls[0]!.text();
  expect(body).not.toMatch(
    /mail-only|google-identity|discard-me|example.com|private-google-fixture/,
  );
  expect(body).not.toContain(session.proof);
  await expect(
    verifySession(googleConfig()!, origin, session.proof),
  ).resolves.toEqual({ email, sub: "second" });
  process.env.GOOGLE_CLIENT_SECRET = "rotated";
  expect((await generate(session.proof)).status).toBe(401);
});
test("code exchange rejects cross-site requests, missing consent, invalid identities and expired grants", async () => {
  const { grant, user, exchanges } = mockGoogle();
  expect(
    (await exchange("one-use", { ...options, origin: "https://other.example" }))
      .status,
  ).toBe(403);
  expect(
    (await exchange("one-use", { ...options, "X-Requested-With": "" })).status,
  ).toBe(403);
  expect((await exchange("")).status).toBe(400);
  expect(exchanges()).toBe(0);
  expect((await exchange("bad")).status).toBe(401);
  grant.scope = "openid email";
  expect((await exchange()).status).toBe(403);
  grant.scope = gmailScope;
  user.email_verified = false;
  expect((await exchange()).status).toBe(403);
  user.email_verified = true;
  user.azp = "wrong-client";
  expect((await exchange()).status).toBe(403);
  user.azp = clientId;
  grant.expiry_date = Date.now() - 1;
  expect((await exchange()).status).toBe(401);
  delete process.env.GOOGLE_CLIENT_SECRET;
  expect((await exchange()).status).toBe(503);
});

test("the AI proof expires even if the tab retains a copy", async () => {
  const clock = Date.now;
  const past = clock() - 7200000;
  let proof: string;
  try {
    Date.now = () => past;
    mockGoogle();
    const res = await exchange();
    expect(res.status).toBe(200);
    proof = (await res.json()).proof;
  } finally {
    Date.now = clock;
  }
  expect((await generate(proof)).status).toBe(401);
});
