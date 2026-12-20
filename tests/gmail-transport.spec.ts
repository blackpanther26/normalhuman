import { test, expect } from "@playwright/test";
import { Gmail } from "../src/lib/gmail/api";

const originalFetch = globalThis.fetch;
test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("concurrent unauthorized responses and the timer expire Gmail once", async () => {
  let expired = 0;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response(null, { status: 401 });
  };
  const gmail = new Gmail("mock", Date.now() + 60_000, () => expired++);
  const requests = [gmail.profile(), gmail.labels()];
  await Promise.all(
    requests.map((request) =>
      expect(request).rejects.toMatchObject({ status: 401 }),
    ),
  );
  gmail.expire();
  await expect(gmail.profile()).rejects.toThrow("Session closed");
  expect(expired).toBe(1);
  expect(calls).toBe(2);
});

test("an expired token never leaves the browser", async () => {
  let expired = false;
  let sent = false;
  globalThis.fetch = async () => {
    sent = true;
    return new Response(null, { status: 401 });
  };
  const gmail = new Gmail("mock", Date.now() - 1, () => {
    expired = true;
  });
  await expect(gmail.profile()).rejects.toThrow("Reconnect to Gmail");
  expect(expired).toBe(true);
  expect(sent).toBe(false);
});
