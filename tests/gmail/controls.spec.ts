import { expect, test } from "@playwright/test";
import { click, fixture } from "./fixture";

test("the label dialog follows the theme and restores focus on cancellation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await fixture(page);
  await click(page, "Folders");
  const trigger = page.getByRole("button", { name: "Create label" });
  const dialog = page.getByRole("dialog", { name: "New Gmail label" });
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    await trigger.click();
    await expect(dialog).toHaveCSS(
      "background-color",
      colorScheme === "dark" ? "rgb(20, 20, 26)" : "rgb(255, 255, 255)",
    );
    await expect(dialog).toBeInViewport({ ratio: 1 });
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    const input = dialog.getByLabel("Label name");
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("");
    await input.fill("Personal");
    if (colorScheme === "dark") await input.press("Escape");
    else await click(page, "Cancel");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  }
  await expect(page.getByRole("button", { name: "Personal" })).toHaveCount(0);
});

test("active search keeps both filters and Search aligned at every panel width", async ({
  page,
}) => {
  await fixture(page);
  await page.getByLabel("Search mail").fill("train");
  await click(page, "Search");
  await expect(
    page.getByRole("button", { name: "Clear", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search mode").selectOption("vector");
  await page.getByLabel("Filter", { exact: true }).selectOption("unread");
  for (const width of [1366, 962, 375, 320]) {
    await page.setViewportSize({ width, height: 720 });
    const boxes = await page
      .locator(".search-options select, .search-options button")
      .evaluateAll((elements) =>
        elements.map((el) => {
          const { top, height, left, right } = el.getBoundingClientRect();
          return { top, height, left, right };
        }),
      );
    expect(boxes).toHaveLength(3);
    for (const [i, box] of boxes.entries()) {
      expect(box.top).toBe(boxes[0]!.top);
      expect(box.height).toBe(boxes[0]!.height);
      expect(box.height).toBeGreaterThanOrEqual(38);
      if (i) expect(box.left - boxes[i - 1]!.right).toBeGreaterThanOrEqual(6);
    }
  }
});

test("message display controls wrap clear of the email and stay inside the reader", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await fixture(page, "inline");
  await page.locator(".list .row").first().click();
  const options = page.getByRole("group", { name: "Message display" });
  await expect(
    options.getByRole("button", { name: "Original colors" }),
  ).toBeVisible();
  const frame = page.locator('iframe[title="Formatted email"]');
  await expect(frame.contentFrame().locator("h2")).toBeVisible();
  for (const width of [1440, 962, 375, 320]) {
    await page.setViewportSize({ width, height: 720 });
    const bottom = await options.evaluate((el) =>
      Math.max(
        ...Array.from(
          el.children,
          (child) => child.getBoundingClientRect().bottom,
        ),
      ),
    );
    expect((await frame.boundingBox())!.y - bottom).toBeGreaterThanOrEqual(12);
    expect(
      await options.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    const toolbar = page.locator(".reader .bar");
    expect((await toolbar.boundingBox())!.height).toBeLessThan(80);
    const inset = await frame
      .contentFrame()
      .locator("body")
      .evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
    expect(inset).toBeGreaterThanOrEqual(12);
  }
});
