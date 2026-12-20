import { expect, test } from "@playwright/test";
import { click, fixture } from "./fixture";

test("star, archive and restore a conversation in dark mode", async ({
  page,
}) => {
  const state = await fixture(page);
  await click(page, "Toggle theme");
  const rail = page.locator(".list .row").filter({ hasText: "Itinerary" });
  await rail.click();
  await click(page, "Toggle star");
  await expect.poll(() => state.labels).toContain("STARRED");
  await expect(page.getByText("Updated in Gmail.")).toBeVisible();
  await click(page, "Archive");
  await expect(rail).toHaveCount(0);
  await click(page, "All mail");
  await rail.click();
  await click(page, "Move to inbox");
  await expect.poll(() => state.labels).toContain("INBOX");
  await expect(
    page.getByRole("button", { name: "Archive", exact: true }),
  ).toBeVisible();
  await click(page, "Toggle star");
  await expect.poll(() => state.labels).not.toContain("STARRED");
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("Gmail query and filter survive pagination and clear together", async ({
  page,
}) => {
  await fixture(page);
  const queries: string[] = [];
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (url.pathname.endsWith("/me/threads") && url.searchParams.has("q"))
      queries.push(
        url.searchParams.get("q") +
          "|" +
          (url.searchParams.get("pageToken") || ""),
      );
  });
  await page.getByLabel("Search mode").selectOption("gmail");
  await page.getByLabel("Filter", { exact: true }).selectOption("star");
  const input = page.getByLabel("Search mail");
  await input.fill("from:lee@example.net");
  await input.press("Enter");
  await click(page, "Load more");
  await expect(page.locator(".list .row")).toHaveCount(4);
  expect(queries).toEqual([
    "from:lee@example.net is:starred|",
    "from:lee@example.net is:starred|more",
  ]);
  await click(page, "Clear");
  await expect(input).toHaveValue("");
  await expect(page.getByLabel("Filter", { exact: true })).toHaveValue("all");
  await expect(page.locator(".list .row")).toHaveCount(3);
});

test("multiple drafts on one thread select and discard only the intended draft", async ({
  page,
}) => {
  await fixture(page);
  let ids = ["a", "b"];
  await page.route("**/users/me/drafts**", async (r) => {
    const req = r.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith("/drafts"))
      return r.fulfill({ json: { drafts: ids.map((id) => ({ id })) } });
    const id = path.split("/").at(-1)!;
    if (req.method() === "DELETE") {
      ids = ids.filter((value) => value !== id);
      return r.fulfill({ status: 204 });
    }
    return r.fulfill({
      json: {
        message: {
          id,
          threadId: "shared",
          internalDate: "1700000000000",
          labelIds: ["DRAFT"],
          payload: {
            mimeType: "text/plain",
            headers: [{ name: "Subject", value: "Draft " + id }],
            body: {
              data: Buffer.from("Draft text " + id).toString("base64url"),
            },
          },
        },
      },
    });
  });
  await click(page, "Drafts");
  const rows = page.locator(".list .row");
  await expect(rows).toHaveCount(2);
  await rows.last().click();
  await expect(page.locator(".row.chosen")).toHaveCount(1);
  await expect(page.locator(".row.chosen")).toContainText("Draft b");
  page.once("dialog", (d) => d.dismiss());
  await click(page, "Discard draft");
  expect(ids).toEqual(["a", "b"]);
  page.once("dialog", (d) => d.accept());
  await click(page, "Discard draft");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Draft a");
  expect(ids).toEqual(["a"]);
});

test("creating a label trims its name, reports failure and permits retry", async ({
  page,
}) => {
  await fixture(page);
  await expect(page.getByRole("button", { name: "Project" })).toBeVisible();
  const attempts: string[] = [];
  await page.route("**/users/me/labels", (route) => {
    const request = route.request();
    const label = { name: "Receipts", id: "Label_new", type: "user" };
    if (request.method() === "GET")
      return route.fulfill({ json: { labels: [label] } });
    attempts.push(request.postDataJSON().name);
    return attempts.length === 1
      ? route.fulfill({ status: 403, json: {} })
      : route.fulfill({ json: label });
  });
  await click(page, "Create label");
  const dialog = page.getByRole("dialog", { name: "New Gmail label" });
  const input = dialog.getByLabel("Label name");
  const submit = dialog.getByRole("button", { name: "Create label" });
  await expect(input).toBeFocused();
  await input.fill("   ");
  await expect(submit).toBeDisabled();
  await input.fill(" Project ");
  await expect(dialog.getByRole("alert")).toContainText("already exists");
  await expect(submit).toBeDisabled();
  expect(attempts).toHaveLength(0);
  await input.fill("  Receipts  ");
  await input.press("Enter");
  await expect(dialog.getByRole("alert")).toContainText("Access denied");
  await expect(input).toHaveValue("  Receipts  ");
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Receipts", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".gmail").getByRole("alert")).toHaveCount(0);
  expect(attempts).toEqual(["Receipts", "Receipts"]);
});

test("starring a local search result keeps the search and the draft list separate", async ({
  page,
}) => {
  const state = await fixture(page);
  await expect(page.locator(".index")).toContainText("3 indexed");
  await click(page, "Drafts");
  const rows = page.locator(".list .row");
  await expect(rows).toHaveCount(1);
  await page.getByLabel("Search mail").fill("puppy");
  await click(page, "Search");
  await expect(page.getByText("Local results")).toBeVisible();
  await rows.first().click();
  await click(page, "Toggle star");
  await expect(page.getByText("Updated in Gmail.")).toBeVisible();
  expect(state.labels).toContain("STARRED");
  await expect(page.getByText("Local results")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Reply", exact: true }),
  ).toBeVisible();
  await click(page, "Clear");
  await expect(rows).toHaveCount(1);
  await rows.first().click();
  await expect(page.getByRole("button", { name: "Edit draft" })).toBeVisible();
});
