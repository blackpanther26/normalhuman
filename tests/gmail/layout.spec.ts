import { newsletter } from "./newsletter";
import { test, expect } from "@playwright/test";
import { fixture, click } from "./fixture";
test("mailbox spacing, focus and scrolling on desktop, narrow and short screens", async ({
  page,
}) => {
  test.setTimeout(65000);
  await fixture(page, "inline", newsletter);
  const snap = async (name: string) => {
    if (process.env.CAPTURE)
      await page.screenshot({ path: "../work/layout-" + name + ".png" });
  };
  const noOverflow = async (selector: string) => {
    const overflow = await page
      .locator(selector)
      .evaluateAll((nodes) =>
        nodes
          .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
          .map(
            (el) =>
              el.className + " " + el.clientWidth + " vs " + el.scrollWidth,
          ),
      );
    expect(overflow).toEqual([]);
  };
  const rows = page.locator(".list .row");
  await rows.first().click();
  await expect(
    page.getByRole("button", { name: "Show images", exact: true }),
  ).toBeVisible();
  const index = await page.locator(".index").boundingBox();
  const first = await rows.first().boundingBox();
  expect(first!.y - index!.y - index!.height).toBeGreaterThanOrEqual(9);
  await snap("inbox");
  await rows.last().click();
  const last = await rows.last().boundingBox();
  const load = await page
    .getByRole("button", { name: "Load more" })
    .boundingBox();
  expect(load!.y - last!.y - last!.height).toBeGreaterThanOrEqual(12);
  await click(page, "Reply");
  await page.getByLabel("Cc", { exact: true }).focus();
  await page.getByRole("dialog").evaluate(async (el) => {
    await Promise.all(
      el.getAnimations().map((animation) => animation.finished),
    );
  });
  const fields = page.locator(".compose-addresses input");
  const gaps = await fields.evaluateAll((list) =>
    list
      .slice(1)
      .map(
        (el, i) =>
          el.getBoundingClientRect().top -
          list[i]!.getBoundingClientRect().bottom,
      ),
  );
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(8);
  await expect(page.locator(".compose-addresses label").first()).toHaveCSS(
    "border-bottom-width",
    "0px",
  );
  await snap("reply");
  await page.getByLabel("Attach files").setInputFiles({
    name: "document".repeat(23) + ".txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Example"),
  });
  for (const width of [1024, 375, 320]) {
    await page.setViewportSize({ width, height: 720 });
    const dialog = await page.getByRole("dialog").boundingBox();
    expect(dialog!.x).toBeGreaterThanOrEqual(0);
    expect(dialog!.x + dialog!.width).toBeLessThanOrEqual(width);
    expect(dialog!.y).toBeGreaterThanOrEqual(0);
    expect(dialog!.y + dialog!.height).toBeLessThanOrEqual(720);
    await noOverflow(
      '[role="dialog"],.composer,.compose-addresses,.compose-body,.tools',
    );
    if (width === 375) await snap("mobile-reply");
  }
  page.once("dialog", (d) => d.accept());
  await click(page, "Close");
  await page.setViewportSize({ width: 1366, height: 860 });
  await click(page, "Toggle theme");
  await snap("dark");
  await page.route("**/users/me/labels", (r) =>
    r.fulfill({
      json: {
        labels: Array.from({ length: 40 }, (_, i) => ({
          name: "Folder " + i + " with a long descriptive title",
          id: "F" + i,
          type: "user",
        })),
      },
    }),
  );
  await page.reload();
  await expect(page.locator(".sidebar nav button")).toHaveCount(46);
  await rows.last().click();
  const bounds = await page.locator(".sidebar nav").boundingBox();
  const footer = await page.locator(".sidefoot").boundingBox();
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(footer!.y + 1);
  for (const [width, height] of [
    [1024, 640],
    [962, 550],
    [375, 740],
    [320, 640],
    [720, 320],
  ] as const) {
    await page.setViewportSize({ width, height });
    await noOverflow(
      "body,.gmail-grid,.reader,.reader .bar,.reading,.list,.sidebar,.message-list,.search-options",
    );
    if (width > 960) continue;
    await click(page, "Back to list");
    await noOverflow("body,.list,.list .bar,.search-options,.message-list");
    if (width === 375) await snap("mobile");
    await click(page, "Folders");
    await noOverflow("body,.sidebar,.sidebar nav,.sidefoot");
    await click(page, "Back to inbox");
    await rows.first().click();
    await expect(page.getByRole("button", { name: "Reply" })).toBeVisible();
  }
});
