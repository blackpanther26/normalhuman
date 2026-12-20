import { test, expect } from "@playwright/test";
import { fixture, click } from "./fixture";
test("opening cached mail clears unread once, skips global busy UI and keeps manual unread", async ({
  page,
}) => {
  const state = await fixture(page);
  await expect(page.locator(".index")).toContainText("3 indexed");
  const first = page.locator(".list .row").first();
  const dot = first.locator(".dot");
  await expect(dot).toBeVisible();
  const count = state.fetches;
  await page.evaluate(() => {
    const banner = new MutationObserver(() => {
      if (
        document
          .querySelector(".notice")
          ?.textContent?.includes("Contacting Gmail")
      )
        document.body.dataset.banner = "yes";
    });
    banner.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await first.click();
  await expect(page.locator(".reader article")).toContainText("train departs");
  await expect(dot).toHaveCount(0);
  await expect.poll(() => state.reads).toBe(1);
  await first.click();
  await expect(page.getByRole("button", { name: "Mark unread" })).toBeVisible();
  expect(state.reads).toBe(1);
  expect(state.fetches).toBe(count);
  expect(await page.locator("body").getAttribute("data-banner")).toBeNull();
  await click(page, "Mark unread");
  await expect(dot).toBeVisible();
  await click(page, "Mark read");
  await expect(dot).toHaveCount(0);
  await expect.poll(() => state.reads).toBe(2);
  await click(page, "Reply");
  const to = page.getByLabel("To", { exact: true });
  await to.focus();
  for (const field of ["To", "Cc", "Bcc", "Subject"]) {
    const input = page.getByLabel(field, { exact: true });
    await input.focus();
    const spacing = await input.evaluate((el) => {
      const st = getComputedStyle(el);
      return (
        Math.min(parseFloat(st.paddingLeft), parseFloat(st.paddingRight)) +
        parseFloat(st.outlineOffset)
      );
    });
    expect(spacing).toBeGreaterThanOrEqual(8);
  }
  await to.focus();
  if (process.env.CAPTURE)
    await page
      .getByRole("dialog")
      .screenshot({ path: "../work/new-reply.png" });
});
test("auto-read rolls back in local results and inbox if Gmail refuses", async ({
  page,
}) => {
  const state = await fixture(page);
  state.denyRead = true;
  await expect(page.locator(".index")).toContainText("3 indexed");
  await page.getByLabel("Search mail").fill("railway");
  await click(page, "Search");
  const first = page.locator(".list .row").first();
  await expect(first).toContainText("Itinerary");
  await first.click();
  await expect(page.locator(".gmail").getByRole("alert")).toContainText(
    "couldn’t mark",
  );
  await expect(first.locator(".dot")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark read" })).toBeVisible();
  state.denyRead = false;
  await first.click();
  await expect(first.locator(".dot")).toHaveCount(0);
  await expect.poll(() => state.reads).toBe(2);
  await click(page, "Inbox");
  await expect(page.locator(".list .row").first()).toContainText("Itinerary");
  await expect(page.locator(".list .row").first().locator(".dot")).toHaveCount(
    0,
  );
});
