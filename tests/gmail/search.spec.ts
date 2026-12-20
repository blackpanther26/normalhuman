import { test, expect } from "@playwright/test";
import { fixture, click } from "./fixture";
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

test("restoring an expired history cursor fetches the recent page once", async ({
  page,
}) => {
  const state = await fixture(page);
  await click(page, "Index older mail");
  await expect(page.locator(".index")).toContainText("4 indexed");
  state.change = true;
  state.stale = true;
  let recentPages = 0;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      url.pathname.endsWith("/me/threads") &&
      !url.searchParams.has("labelIds") &&
      !url.searchParams.has("pageToken")
    )
      recentPages++;
  });
  await page.reload();
  await expect(page.locator(".index")).toContainText("3 indexed");
  expect(state.history).toBe(1);
  expect(recentPages).toBe(1);
});

test("Gmail remains usable if the browser cannot start the search worker", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.Worker = class {
      constructor() {
        throw new Error("Worker unavailable");
      }
    } as unknown as typeof Worker;
  });
  await fixture(page);
  await page.getByLabel("Search mail").fill("train");
  await click(page, "Search");
  await expect(page.locator(".index").getByRole("alert")).toContainText(
    "Use Gmail search",
  );
  await expect(
    page.getByRole("button", { name: "Retry semantic search" }),
  ).toHaveCount(0);
  await expect(page.getByText("Searching…")).toHaveCount(0);
  await page.getByLabel("Search mode").selectOption("gmail");
  const query = page.waitForRequest(
    (req) => new URL(req.url()).searchParams.get("q") === "train",
  );
  await click(page, "Search");
  await query;
  await expect(page.locator(".list .row")).toHaveCount(3);
});

test("a late search failure cannot replace the next search results", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (data: {
      kind: string;
      request: number;
    }) {
      if (data.kind === "search" && data.request === 1) {
        document.addEventListener(
          "finish-first-search",
          () =>
            this.dispatchEvent(
              new MessageEvent("message", {
                data: { kind: "error", request: 1, error: "Outdated error" },
              }),
            ),
          { once: true },
        );
        return;
      }
      post.call(this, data);
    };
  });
  await fixture(page);
  await expect(page.locator(".index")).toContainText("3 indexed");
  const input = page.getByLabel("Search mail");
  await input.fill("train");
  await click(page, "Search");
  await expect(page.getByText("Searching…")).toBeVisible();
  await input.fill("basil");
  await click(page, "Search");
  await expect(page.locator(".list .row")).toContainText("Dinner plans");
  await page.evaluate(() =>
    document.dispatchEvent(new Event("finish-first-search")),
  );
  await expect(page.locator(".index")).not.toContainText("Outdated error");
  await expect(page.locator(".list .row")).toContainText("Dinner plans");
});
