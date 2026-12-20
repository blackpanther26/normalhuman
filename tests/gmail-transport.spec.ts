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

for (const folder of ["INBOX", "DRAFT"]) {
  test(`${folder} skips items removed after listing and keeps pagination`, async () => {
    const gmail = new Gmail("mock", Date.now() + 60000, () => {});
    globalThis.fetch = async (url) => {
      const path = new URL(String(url)).pathname;
      if (path.endsWith("/gone")) return new Response(null, { status: 404 });
      const message = {
        id: "m",
        threadId: "t",
        payload: {},
        internalDate: "123",
      };
      if (path.endsWith("/keep"))
        return Response.json(
          folder === "DRAFT"
            ? { message }
            : { id: "t", historyId: "1", messages: [message] },
        );
      return Response.json({
        [folder === "DRAFT" ? "drafts" : "threads"]: [
          { id: "gone" },
          { id: "keep" },
        ],
        nextPageToken: "next",
      });
    };
    const result = await gmail.list(folder);
    expect(result.items.map((t) => t.id)).toEqual(["t"]);
    expect(result.next).toBe("next");
  });
}

test("a quota failure while opening a page stays visible", async () => {
  const gmail = new Gmail("mock", Date.now() + 60000, () => {});
  globalThis.fetch = async (url) =>
    String(url).includes("/threads/")
      ? new Response(null, { status: 429 })
      : Response.json({ threads: [{ id: "t" }] });
  await expect(gmail.list("ALL")).rejects.toMatchObject({ status: 429 });
});
