import { test, expect } from "@playwright/test";
import { fixture, click } from "./fixture";
import { suggestionText } from "../../src/app/gmail/ai/suggestion-text";

test("a rough draft with no instructions gets an editable rewrite and an undoable replacement", async ({
  page,
}) => {
  const state = await fixture(page);
  const draft = "congrats on the new job!! want coffee this weekend??";
  const rewrite =
    "Congratulations on your new job! Would you like to get coffee this weekend?";
  const requests: { task: string; context: string; prompt: string }[] = [];
  await page.route("**/api/write/", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { text: rewrite } });
  });
  await click(page, "Compose");
  const body = page.getByLabel("Message body");
  await body.fill(draft);
  await click(page, "Suggest draft");
  const preview = page.getByRole("dialog", { name: "Suggest draft" });
  await expect(preview.getByLabel("Instructions")).toHaveValue(
    /Rewrite my draft/,
  );
  expect(requests).toHaveLength(0);
  await click(page, "Send to Cloudflare");
  await expect(page.locator(".composer .answer")).toContainText(rewrite);
  expect(requests[0]).toMatchObject({
    task: "draft",
    context: "Draft: " + draft,
    prompt: expect.stringMatching(/Rewrite my draft/),
  });
  await expect(body).toHaveText(draft);
  await click(page, "Replace draft");
  await expect(body).toHaveText(rewrite);
  await click(page, "Undo");
  await expect(body).toHaveText(draft);
  await click(page, "Redo");
  await expect(body).toHaveText(rewrite);
  await click(page, "Suggest draft");
  await expect(preview.getByLabel("Email excerpts")).toHaveValue(
    "Draft: " + rewrite,
  );
  await click(page, "Cancel");
  expect(requests).toHaveLength(1);
  expect(state.sent).toEqual([]);
  expect(state.drafts).toEqual([]);
});

test("echoed text stays in review, respects redaction and retries only on a click", async ({
  page,
}) => {
  const state = await fixture(page);
  const draft = "coffee tomorrow? private detail";
  const sent: string[] = [];
  await page.route("**/api/write/", (r) => {
    sent.push(r.request().postData()!);
    return r.fulfill({
      json: {
        text:
          sent.length === 1
            ? "Coffee tomorrow??"
            : "Would you like to grab coffee tomorrow?",
      },
    });
  });
  await click(page, "Compose");
  const body = page.getByLabel("Message body");
  await body.fill(draft);
  await click(page, "Suggest draft");
  const dialog = page.getByRole("dialog", { name: "Suggest draft" });
  await dialog.getByLabel("Email excerpts").fill("Draft: coffee tomorrow?");
  await click(page, "Send to Cloudflare");
  await expect(dialog.getByRole("alert")).toContainText("repeated your draft");
  expect(sent).toHaveLength(1);
  await expect(body).toHaveText(draft);
  await dialog.getByLabel("Instructions").fill("Make it inviting");
  await click(page, "Send to Cloudflare");
  await expect(page.locator(".composer .answer")).toContainText(
    "Would you like",
  );
  expect(sent).toHaveLength(2);
  expect(sent.join("")).not.toContain("private detail");
  expect(sent[1]).toContain("Make it inviting");
  await body.fill("New text");
  await expect(page.locator(".composer .answer")).toHaveCount(0);
  expect(state.sent).toEqual([]);
});

test("autocomplete inserts just the continuation and a partial draft cannot overwrite the whole body", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/api/write/", (r) =>
    r.fulfill({
      json: {
        text:
          r.request().postDataJSON().task === "complete"
            ? "Let's meet tomorrow. What time works?"
            : "A shorter ending.",
      },
    }),
  );
  await click(page, "Compose");
  const body = page.getByLabel("Message body");
  await body.fill("Let's meet tomorrow.");
  await click(page, "Autocomplete");
  await click(page, "Send to Cloudflare");
  await expect(page.locator(".composer .answer p")).toHaveText(
    "What time works?",
  );
  await click(page, "Insert suggestion");
  await expect(body).toHaveText("Let's meet tomorrow. What time works?");
  await body.fill("Stay here. " + "a".repeat(2100));
  await click(page, "Suggest draft");
  await click(page, "Send to Cloudflare");
  await click(page, "Insert at end");
  await expect(body).toContainText("Stay here.");
  await expect(body).toContainText("A shorter ending.");
});

test("draft echoes are ignored for writing tasks without changing search answers", () => {
  const draft = "Send a reminder";
  for (const task of ["draft", "reply", "complete"] as const) {
    expect(suggestionText({ task, draft }, "Draft: " + draft, draft)).toBe("");
    expect(
      suggestionText(
        { task, draft },
        "Draft: " + draft,
        "Draft: SEND a reminder.",
      ),
    ).toBe("");
  }
  expect(suggestionText({ task: "ask" }, draft, draft)).toBe(draft);
});
