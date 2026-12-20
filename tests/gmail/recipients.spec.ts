import { expect, test } from "@playwright/test";
import PostalMime from "postal-mime";
import { recipients } from "../../src/lib/recipients";
import { click, fixture } from "./fixture";

test("recipient lists reject malformed entries without dropping or guessing addresses", () => {
  expect(recipients("  ")).toEqual([]);
  expect(
    recipients('"Lee, Pat" <pat+work@example.org>; valid@example.net'),
  ).toEqual(["pat+work@example.org", "valid@example.net"]);
  for (const value of [
    "invalid",
    "x@host",
    "a@@example.net",
    "a..b@example.net",
    "ab@-example.com",
    "abc@example.com bad@example.org",
    "x@example.com extra",
    "a@example.org,",
    "Test <foo@example.org",
    "one@example.org <two@example.org>",
    "x@example.com\r\nBcc: y@example.com",
  ])
    expect(() => recipients(value), value).toThrow();
});

test("reply flags a bad Cc before confirmation and keeps the text and attachment for correction", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.locator(".list .row").first().click();
  await click(page, "Reply");
  const cc = page.getByLabel("Cc", { exact: true });
  const body = page.getByLabel("Message body");
  await body.fill("See you soon");
  await page.getByLabel("Attach files").setInputFiles({
    name: "photo.heic",
    mimeType: "image/heic",
    buffer: Buffer.from("test"),
  });
  const prompts: string[] = [];
  page.on("dialog", async (dialog) => {
    prompts.push(dialog.message());
    await dialog.accept();
  });
  await cc.pressSequentially("bad@ma,'s;extra'");
  await cc.press("Tab");
  await expect(cc).toHaveAttribute("aria-invalid", "true");
  await expect(cc).toHaveAccessibleDescription(/Cc.*invalid/);
  await click(page, "Send via Gmail");
  await expect(cc).toBeFocused();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeInViewport();
  expect(prompts).toEqual([]);
  expect(state.sent).toHaveLength(0);
  await expect(body).toHaveText("See you soon");
  await cc.fill('"Lee, Sam" <sam+one@example.org>, second@example.net');
  await expect(cc).toHaveAttribute("aria-invalid", "false");
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveCount(0);
  await click(page, "Send via Gmail");
  await expect.poll(() => state.sent.length).toBe(1);
  expect(prompts).toHaveLength(1);
  expect(prompts[0]).toContain(
    "lee@example.net, sam+one@example.org, second@example.net",
  );
  const sent = await PostalMime.parse(
    Buffer.from(state.sent[0]!.raw, "base64url"),
  );
  expect(sent.cc?.map((item) => item.address)).toEqual([
    "sam+one@example.org",
    "second@example.net",
  ]);
  expect(sent.attachments[0]?.filename).toBe("photo.heic");
  expect(sent.text).toContain("See you soon");
});

test("mobile compose focuses the first invalid field and allows recipient-free drafts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 620 });
  const state = await fixture(page);
  await click(page, "Compose");
  const to = page.getByLabel("To", { exact: true });
  const bcc = page.getByLabel("Bcc", { exact: true });
  await page.getByLabel("Message body").fill("Just a draft");
  await bcc.fill("valid@example.com, invalid@@example.com");
  await expect(bcc).toHaveAccessibleDescription(/Bcc.*Address 2 is invalid/);
  await click(page, "Send via Gmail");
  await expect(to).toBeFocused();
  await expect(to).toHaveAccessibleDescription(/valid email/);
  await to.fill("recipient@example.org");
  await click(page, "Save draft");
  await expect(bcc).toBeFocused();
  await expect(page.getByText(/Bcc.*Address 2 is invalid/)).toBeInViewport();
  expect(state.sent).toHaveLength(0);
  expect(state.drafts).toHaveLength(0);
  await bcc.clear();
  await to.clear();
  await click(page, "Save draft");
  await expect.poll(() => state.drafts.length).toBe(1);
});
