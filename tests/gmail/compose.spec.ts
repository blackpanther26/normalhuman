import { test, expect } from "@playwright/test";
import { fixture, click } from "./fixture";
import PostalMime from "postal-mime";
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

test("formatting, undo and redo work in a Gmail draft without sending", async ({
  page,
}) => {
  const state = await fixture(page);
  await click(page, "Compose");
  const body = page.getByLabel("Message body");
  await body.fill("Meeting notes");
  await click(page, "Heading 2");
  await expect(body.locator("h2")).toHaveText("Meeting notes");
  await expect(page.getByRole("button", { name: "Heading 2" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click(page, "Undo");
  await expect(body.locator("h2")).toHaveCount(0);
  await click(page, "Redo");
  await expect(body.locator("h2")).toHaveText("Meeting notes");
  await click(page, "Bullet list");
  await expect(body.locator("ul li")).toHaveText("Meeting notes");
  expect(state.sent).toHaveLength(0);
  expect(state.drafts).toHaveLength(0);
});

test("large attachments fail locally before confirmation and can be removed", async ({
  page,
}) => {
  const state = await fixture(page);
  await click(page, "Compose");
  await page.getByLabel("To", { exact: true }).fill("pat@example.org");
  await page.getByLabel("Message body").fill("Invoice attached");
  await page.getByLabel("Attach files").evaluate((input: HTMLInputElement) => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array(15 * 1024 * 1024 + 1)], "big.bin"));
    input.files = data.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  let confirmations = 0;
  page.on("dialog", async (d) => {
    confirmations++;
    await d.dismiss();
  });
  await click(page, "Send via Gmail");
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
    "Attachments must total 15 MB or less.",
  );
  expect(confirmations).toBe(0);
  expect(state.sent).toHaveLength(0);
  await click(page, "Remove big.bin");
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveCount(0);
  await click(page, "Save draft");
  await expect.poll(() => state.drafts.length).toBe(1);
});

test("an unconfirmed Gmail draft stays open and can be saved again", async ({
  page,
}) => {
  await fixture(page);
  await click(page, "Compose");
  await page.getByLabel("Message body").fill("Keep this text");
  await page.route("**/users/me/drafts", (r) => r.fulfill({ json: {} }), {
    times: 1,
  });
  await click(page, "Save draft");
  await expect(page.getByRole("alert")).toContainText("did not confirm");
  await expect(page.getByLabel("Message body")).toHaveText("Keep this text");
  await click(page, "Save draft");
  await expect(page.getByText("Saved in Gmail Drafts.")).toBeVisible();
});

test("editing a draft loads its separate HTML body instead of saving the snippet", async ({
  page,
}) => {
  await fixture(page);
  await page.route("**/users/me/drafts/d1?*", (r) =>
    r.fulfill({
      json: {
        message: {
          id: "mrail",
          threadId: "rail",
          internalDate: "1700000000000",
          snippet: "short preview",
          payload: { mimeType: "text/html", body: { attachmentId: "body" } },
        },
      },
    }),
  );
  await page.route("**/users/me/messages/mrail/attachments/body", (r) =>
    r.fulfill({
      json: {
        data: Buffer.from(
          "<p>Complete <strong>draft</strong> body</p>",
        ).toString("base64url"),
      },
    }),
  );
  await click(page, "Drafts");
  await expect(page.locator(".list .row")).toHaveCount(1);
  await page.locator(".list .row").click();
  await click(page, "Edit draft");
  await expect(page.getByLabel("Message body")).toHaveText(
    "Complete draft body",
  );
  await expect(page.getByLabel("Message body").locator("strong")).toHaveText(
    "draft",
  );
});

test("the composer freezes during a save and unlocks after an error", async ({
  page,
}) => {
  await fixture(page);
  await click(page, "Compose");
  await page.getByLabel("Message body").fill("Keep my changes");
  let resume!: () => void;
  const pause = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/users/me/drafts", async (r) => {
    await pause;
    await r.fulfill({ status: 503 });
  });
  await click(page, "Save draft");
  try {
    await expect(page.getByText("Working…")).toBeVisible();
    const subject = page.getByLabel("Subject", { exact: true });
    await subject.focus();
    await expect(subject).not.toBeFocused();
  } finally {
    resume();
  }
  await expect(page.getByRole("alert")).toContainText("Check Drafts");
  await page.getByLabel("Message body").fill("Keep editing");
  await expect(page.getByLabel("Message body")).toHaveText("Keep editing");
});

test("a draft with a missing body cannot overwrite the original with a preview", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.route("**/users/me/drafts/d1?*", (r) =>
    r.fulfill({
      json: {
        message: {
          id: "mrail",
          threadId: "rail",
          internalDate: "1700000000000",
          snippet: "short preview",
          payload: { mimeType: "text/plain", body: { attachmentId: "plain" } },
        },
      },
    }),
  );
  await page.route("**/users/me/messages/mrail/attachments/plain", (r) =>
    r.fulfill({ status: 404 }),
  );
  await click(page, "Drafts");
  await page.locator(".list .row").filter({ hasText: "short preview" }).click();
  await click(page, "Edit draft");
  await expect(page.locator(".gmail").getByRole("alert")).toContainText(
    "load the full message",
  );
  await expect(page.getByLabel("Message body")).toHaveCount(0);
  expect(state.drafts).toHaveLength(0);
  await page.route("**/users/me/messages/mrail/attachments/plain", (r) =>
    r.fulfill({
      json: { data: Buffer.from("full draft text").toString("base64url") },
    }),
  );
  await click(page, "Edit draft");
  await expect(page.getByLabel("Message body")).toHaveText("full draft text");
});
