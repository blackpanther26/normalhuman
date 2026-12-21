import { test, expect, type Page } from "@playwright/test";
import { fixture, click } from "./gmail/fixture";

test.use({ viewport: { width: 1470, height: 923 }, colorScheme: "dark" });

for (const mode of ["guest", "Gmail"]) {
  test(`${mode} never exposes a white email frame before dark content`, async ({
    page,
  }) => {
    if (mode === "guest") await page.goto("/demo/");
    else await fixture(page, "inline");

    const firstPaints = await page.evaluateHandle(() => {
      const backgrounds: string[] = [];
      document.addEventListener(
        "load",
        ({ target }) => {
          if (
            !(target instanceof HTMLIFrameElement) ||
            target.title !== "Formatted email"
          )
            return;
          const sample = () => {
            if (!target.isConnected) return;
            if (getComputedStyle(target).visibility === "hidden") {
              requestAnimationFrame(sample);
              return;
            }
            const root = target.contentDocument!.documentElement;
            backgrounds.push(getComputedStyle(root).backgroundColor);
          };
          sample();
        },
        true,
      );
      return backgrounds;
    });
    await page.locator(".list .row").first().click();
    const frames = page.locator('iframe[title="Formatted email"]');
    await expect(frames.first()).toBeVisible();
    const dark = "rgb(27, 28, 36)";
    const messages = await frames.all();
    for (const frame of messages)
      await expect(frame.contentFrame().locator("html")).toHaveCSS(
        "background-color",
        dark,
      );
    await expect
      .poll(() => firstPaints.jsonValue())
      .toEqual(messages.map(() => dark));
  });
}

async function measure(page: Page) {
  await expect(page.locator(".index")).toContainText("Keyword search ready");
  await expect(page.locator(".message-options").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const selectors = [
      ".sidebar",
      ".brand",
      ".sidebar .primary",
      ".sidebar nav button",
      ".sidefoot",
      ".sidefoot p",
      ".sidefoot button",
      ".sidefoot button[aria-label='Toggle theme']",
      ".list .bar",
      ".list .bar .icon:not(.mobile *)",
      ".search-box",
      ".search-options",
      ".index",
      ".message-list",
      ".reader .bar",
      ".reader .select-control",
      ".reader .bar .accent",
      ".reading h2",
      ".reading article strong",
      ".reading article small",
      ".message-options",
      ".message-view",
      ".show-images",
      ".message-options label",
    ];
    return Object.fromEntries(
      selectors.map((selector) => {
        const node = document.querySelector(selector)!;
        const { x, y, width, height } = node.getBoundingClientRect();
        return [selector, [x, y, width, height].map(Math.round)];
      }),
    );
  });
}

test("guest and Gmail share the same dark mailbox layout and display controls", async ({
  page,
  context,
}) => {
  await fixture(page, "inline");
  await page.locator(".list .row").first().click();
  const signedIn = await measure(page);
  const guest = await context.newPage();
  await guest.goto("/demo/");
  await guest.getByRole("button", { name: /Design review/ }).click();
  expect(await measure(guest)).toEqual(signedIn);
  await expect(guest.locator(".reader .bar button:visible")).toHaveCount(4);
  expect(
    (await guest.locator("nav button").allTextContents()).slice(0, 5),
  ).toEqual(["Inbox", "Starred", "Sent", "Drafts", "All mail"]);
  await expect(guest.getByPlaceholder("Search indexed mail…")).toBeVisible();
});

test("sample display preferences work with local images only", async ({
  page,
}) => {
  const outside: string[] = [];
  await page.goto("/demo/");
  const origin = new URL(page.url()).origin;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== origin || url.pathname.startsWith("/api/"))
      outside.push(url.href);
  });
  await page.getByRole("button", { name: /Design review/ }).click();
  const frame = page.frameLocator('iframe[title="Formatted email"]');
  await expect(frame.getByText(/The new navigation prototypes/)).toBeVisible();
  await expect(frame.locator("img")).toHaveCount(0);
  await click(page, "Original colors");
  await expect(frame.locator("html")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await click(page, "Dark email");
  await click(page, "Plain text");
  await expect(page.locator("article")).toContainText(
    "The new navigation prototypes",
  );
  await click(page, "Show formatted email");
  await click(page, "Show images");
  await expect
    .poll(() =>
      frame
        .locator("img")
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByLabel("Show images for this session").check();
  await page.getByRole("button", { name: /Kyoto/ }).click();
  await expect(page.getByLabel("Show images for this session")).toBeChecked();
  await expect(frame.locator("img")).toHaveAttribute("src", "/gold.svg");
  expect(outside).toEqual([]);
});

test("older sample mail, questions about results and local refresh", async ({
  page,
}) => {
  await page.goto("/demo/");
  await click(page, "Index older mail");
  await expect(page.locator(".index")).toContainText("10 indexed");
  await page.getByLabel("Search mail").fill("orientation");
  await click(page, "Search");
  await expect(page.locator(".row")).toContainText("Volunteer orientation");
  await page
    .getByPlaceholder("Ask about these results")
    .fill("When is orientation?");
  await click(page, "Ask inbox");
  await expect(page.getByRole("dialog")).toContainText("9 AM");
  await click(page, "Close");
  await click(page, "Refresh sample mail");
  await expect(page.getByLabel("Search mail")).toHaveValue("");
  await expect(page.locator(".index")).toContainText("10 indexed");
  await expect(
    page.getByRole("button", { name: "Index older mail" }),
  ).toHaveCount(0);
});
