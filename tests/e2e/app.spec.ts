import { test, expect } from "@playwright/test";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
test("fields, growing composer, bookmark tags and content navigation", async ({
  page,
}, testInfo) => {
  await page.goto("/login");
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toBeEnabled();
  await password.focus();
  await expect(password).toHaveCSS("outline-style", "none");
  await expect(password).toHaveCSS("box-shadow", "none");
  await signIn(page);
  const editor = page.getByRole("textbox", { name: "Paragraph 1" });
  const initial = (await editor.boundingBox())!.height;
  const text = "Resize audit " + randomUUID();
  await editor.fill(
    Array.from({ length: 14 }, (_, i) => `${text} line ${i}`).join("\n"),
  );
  expect((await editor.boundingBox())!.height).toBeGreaterThan(initial * 2);
  expect(
    await editor.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  ).toBe(true);
  await editor.fill(text);
  expect((await editor.boundingBox())!.height).toBeLessThan(initial * 2);
  await page.getByRole("button", { name: "Post thought", exact: true }).click();
  const card = page.locator(".post-card").filter({ hasText: text });
  await card.getByRole("button", { name: "Bookmark", exact: true }).click();
  await page
    .getByLabel("Separate tags with commas")
    .fill("#alpha, beta, verylongbookmarktagfornarrowphonewidth");
  await page.getByRole("button", { name: "Save tags", exact: true }).click();
  await card.getByRole("link", { name: "#alpha", exact: true }).click();
  await expect(page).toHaveURL(/bookmarks\?tag=alpha$/);
  const filters = page.getByRole("group", { name: "Filter bookmarks by tag" });
  await expect(
    filters.getByRole("button", { name: "#alpha", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await card
    .locator(".post-tags")
    .getByRole("link", { name: "#beta", exact: true })
    .click();
  await expect(
    filters.getByRole("button", { name: "#beta", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(
    filters.getByRole("button", { name: "#alpha", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.setViewportSize({ width: 320, height: 720 });
  await expect(card).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("bookmarks-320.png"),
    fullPage: true,
  });
  await page.locator(".post-content-link").filter({ hasText: text }).click();
  await expect(page).toHaveURL(/\/post\/[a-f0-9-]+$/);
  await expect(page.locator(".post-content")).toContainText(text);
  await page.goto("/explore");
  const search = page.getByRole("textbox", { name: "Search your thoughts" });
  await search.fill(text);
  expect(
    await search.evaluate((el) => [
      getComputedStyle(el).outlineStyle,
      getComputedStyle(el).boxShadow,
    ]),
  ).toEqual(["none", "none"]);
  await page.locator(".post-content-link").filter({ hasText: text }).click();
  await expect(page).toHaveURL(/\/post\/[a-f0-9-]+$/);
});
test("minimal login and locally bundled icons remain usable", async ({
  page,
}, testInfo) => {
  await page.goto("/login");
  await expect(page.getByRole("heading")).toHaveText("mythought.");
  await expect(page.locator("main input")).toHaveCount(1);
  await expect(page.locator("main svg, main img")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("login.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page
      .locator(".login-form")
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  await signIn(page);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByText("Loading…", { exact: true })).toHaveCount(0);
  await expect(page.locator(".main-column svg")).toHaveCount(0);
  await expect(
    page.locator(".welcome, .right-column, .private-badge"),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 700, height: 900 });
  const icon = page.locator(".sidebar .nav-item .app-icon").first();
  await expect(icon).toBeVisible();
  expect(
    await icon.evaluate((el) => getComputedStyle(el, "::before").fontFamily),
  ).toContain("bootstrap-icons");
  expect(
    await page.evaluate(() => document.fonts.check('20px "bootstrap-icons"')),
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("home-tablet.png") });
  await page.setViewportSize({ width: 320, height: 720 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("ordered rich blocks and media survive publication and editing", async ({
  page,
}) => {
  await signIn(page);
  const text = "Ordered blocks " + randomUUID();
  await page.getByRole("textbox", { name: "Paragraph 1" }).fill(text);
  await page
    .getByRole("combobox", { name: "Add a block" })
    .selectOption("heading");
  await page
    .getByRole("textbox", { name: "Heading 2" })
    .fill("A heading after the image");
  const bytes = await sharp({
    create: { width: 40, height: 30, channels: 3, background: "#90a77f" },
  })
    .png()
    .toBuffer();
  await page.locator(".composer input[type=file]").setInputFiles({
    name: "ordered.png",
    mimeType: "image/png",
    buffer: bytes,
  });
  await expect(page.locator(".attachment-strip>div")).toHaveCount(1);
  await page
    .getByRole("combobox", { name: "Add a block" })
    .selectOption("quote");
  await page
    .getByRole("textbox", { name: "Quote 4" })
    .fill("One image, one small memory.");
  await page.getByRole("button", { name: "Move up 3", exact: true }).click();
  await page.getByRole("button", { name: "Post thought", exact: true }).click();
  const card = page.locator(".post-card").filter({ hasText: text });
  await card.getByRole("link", { name: "Open thought", exact: true }).click();
  await expect(page.locator(".post-content .media-grid")).toBeVisible();
  expect(
    await page
      .locator(".post-content")
      .first()
      .evaluate((el) => Array.from(el.children).map((c) => c.tagName)),
  ).toEqual(["P", "DIV", "H3", "BLOCKQUOTE"]);
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox", { name: "Heading 3" })).toHaveValue(
    "A heading after the image",
  );
  await dialog
    .getByRole("textbox", { name: "Quote 4" })
    .fill("An edited memory.");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".post-content blockquote")).toHaveText(
    "An edited memory.",
  );
});
async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page
    .getByLabel("Password", { exact: true })
    .fill("e2e-private-password");
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Home", exact: true }),
  ).toBeVisible();
}
test("server drafts cross sessions, offline recovery, and two-device conflict", async ({
  page,
  browser,
}) => {
  await signIn(page);
  const original = "Draft across devices " + Date.now();
  await page.getByRole("textbox", { name: "Paragraph 1" }).fill(original);
  await expect(
    page.getByRole("button", { name: "Saved", exact: true }),
  ).toBeVisible();
  const secondContext = await browser.newContext({
    baseURL: "http://localhost:3100",
  });
  const second = await secondContext.newPage();
  await signIn(second);
  await second.goto("/drafts");
  const draft = second.locator(".draft-card").filter({ hasText: original });
  await draft.getByRole("button", { name: "Resume" }).click();
  await expect(
    second.getByRole("dialog").getByRole("textbox", { name: "Paragraph 1" }),
  ).toHaveValue(original);
  await page.context().setOffline(true);
  await page
    .getByRole("textbox", { name: "Paragraph 1" })
    .fill(original + " offline");
  await expect(
    page.getByRole("button", {
      name: "Offline / changes pending",
      exact: true,
    }),
  ).toBeVisible();
  await page.context().setOffline(false);
  await expect(
    page.getByRole("button", { name: "Saved", exact: true }),
  ).toBeVisible();
  await second
    .getByRole("dialog")
    .getByRole("textbox", { name: "Paragraph 1" })
    .fill(original + " second device");
  await expect(
    second.getByRole("heading", {
      name: "This thought changed in another tab or device.",
    }),
  ).toBeVisible();
  await expect(second.locator(".compare")).toContainText("offline");
  await expect(second.locator(".compare")).toContainText("second device");
  await second
    .getByRole("button", { name: "Keep my version as a separate draft" })
    .click();
  await expect(
    second.getByRole("button", { name: "Saved", exact: true }),
  ).toBeVisible();
  await second
    .getByRole("dialog")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await second.reload();
  await expect(
    second.locator(".draft-card").filter({ hasText: original }),
  ).toHaveCount(2);
  await secondContext.close();
});
test("H.264 video upload, private playback endpoint, and byte ranges", async ({
  page,
}) => {
  await signIn(page);
  const text = "Video " + randomUUID();
  await page.getByRole("textbox", { name: "Paragraph 1" }).fill(text);
  await page
    .locator(".composer input[type=file]")
    .setInputFiles("tests/fixtures/short-h264.mp4");
  await expect(page.locator(".attachment-strip>div")).toHaveCount(1);
  await page.getByRole("button", { name: "Post thought", exact: true }).click();
  const card = page.locator(".post-card").filter({ hasText: text });
  await card.getByRole("button", { name: "Media 1 / 1", exact: true }).click();
  const viewer = page.getByRole("dialog");
  await expect(viewer.locator("video")).toBeVisible();
  const url = await viewer.locator("video").getAttribute("src");
  const response = await page.request.get(url!, {
    headers: { Range: "bytes=0-99" },
  });
  expect(response.status()).toBe(206);
  expect((await response.body()).length).toBe(100);
  await expect(
    viewer.getByRole("link", { name: "Download original" }),
  ).toBeVisible();
  await viewer.getByRole("button", { name: "Close", exact: true }).click();
});
test("anonymous pages, data, originals, and thumbnails are closed", async ({
  page,
  request,
}) => {
  await page.goto("/bookmarks");
  await expect(page).toHaveURL(/login/);
  for (const url of [
    "/api/data",
    "/api/data?kind=profile",
    "/api/media/00000000-0000-4000-8000-000000000001",
    "/api/media/00000000-0000-4000-8000-000000000001?thumb",
  ])
    expect((await request.get(url)).status()).toBe(401);
  expect(
    (
      await request.post("/api/data", {
        data: { action: "like" },
        headers: { Origin: "https://evil.invalid" },
      })
    ).status(),
  ).toBe(403);
});
test("text, autosave, reply, like, tags, hidden branches, three views, logout", async ({
  page,
}) => {
  await signIn(page);
  const text = "Browser thought " + Date.now();
  await page.getByRole("textbox", { name: "Paragraph 1" }).fill(text);
  await expect(
    page.getByRole("button", { name: "Saved", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Paragraph 1" })).toHaveValue(
    text,
  );
  await page.getByRole("button", { name: "Post thought", exact: true }).click();
  await expect(
    page.locator(".post-content").filter({ hasText: text }),
  ).toBeVisible();
  const card = page.locator("article.post-card").filter({ hasText: text });
  await card.getByRole("button", { name: "Like", exact: true }).click();
  await expect(
    card.getByRole("button", { name: "Unlike", exact: true }),
  ).toBeVisible();
  await card.getByRole("button", { name: "Bookmark", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Separate tags with commas")
    .fill("memories, thoughts");
  await dialog.getByRole("button", { name: "Save tags" }).click();
  await expect(card.getByRole("link", { name: "#memories" })).toBeVisible();
  await card.getByRole("button", { name: "Branch", exact: true }).click();
  const branch = "Hidden branch " + Date.now();
  await dialog.getByRole("textbox", { name: "Paragraph 1" }).fill(branch);
  await expect(
    dialog.getByRole("checkbox", { name: "MyBranches Only" }),
  ).not.toBeChecked();
  await dialog.getByRole("button", { name: "Post thought" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.locator(".post-content").filter({ hasText: branch }),
  ).toHaveCount(0);
  await page.goto("/explore");
  await page
    .getByRole("textbox", { name: "Search your thoughts" })
    .fill(branch);
  await expect(
    page.locator(".post-content").filter({ hasText: branch }),
  ).toBeVisible();
  await page
    .locator("article.post-card")
    .filter({ hasText: branch })
    .getByRole("link", { name: "Explore branches" })
    .click();
  for (const mode of ["Network", "Conversation", "Tree"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await expect(
      page.getByRole("button", { name: mode, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page
    .locator("article.post-card")
    .filter({ hasText: branch })
    .getByRole("link", { name: "Reply", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Leave yourself a reply…" })
    .fill("A note to myself");
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await expect(
    page.locator(".reply-card").filter({ hasText: "A note to myself" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.locator(".reply-card").filter({ hasText: "A note to myself" }),
  ).toBeVisible();
  await page.goto("/bookmarks");
  await page.getByRole("button", { name: "#memories", exact: true }).click();
  await expect(page).toHaveURL(/bookmarks\?tag=memories$/);
  await expect(
    page.getByRole("button", { name: "#memories", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.locator(".post-content").filter({ hasText: text }),
  ).toBeVisible();
  await page.goto("/settings");
  const oldTheme = await page.locator(".app").getAttribute("data-theme");
  await page
    .getByRole("button", {
      name: oldTheme === "light" ? "Light" : "Dark",
      exact: true,
    })
    .click();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-theme",
    oldTheme === "light" ? "dark" : "light",
  );
  await page.reload();
  await expect(page.locator(".app")).toHaveAttribute(
    "data-theme",
    oldTheme === "light" ? "dark" : "light",
  );
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    await page.evaluate(() => innerWidth),
  );
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/login/);
  expect((await page.request.get("/api/data")).status()).toBe(401);
});
test("five media items, second-index viewer, Escape, and no public media", async ({
  page,
}) => {
  await signIn(page);
  const text = "Five photos " + Date.now();
  await page.getByRole("textbox", { name: "Paragraph 1" }).fill(text);
  const bytes = await sharp({
    create: { width: 80, height: 60, channels: 3, background: "#a8b797" },
  })
    .png()
    .toBuffer();
  await page.locator(".composer input[type=file]").setInputFiles(
    Array.from({ length: 5 }, (_, i) => ({
      name: `photo-${i}.png`,
      mimeType: "image/png",
      buffer: bytes,
    })),
  );
  await expect(page.locator(".attachment-strip>div")).toHaveCount(5);
  await page.getByRole("button", { name: "Post thought" }).click();
  const card = page.locator("article.post-card").filter({ hasText: text });
  await expect(card.locator(".overflow-count")).toHaveText("+1");
  await card.getByRole("button", { name: "Media 2 / 5", exact: true }).click();
  const viewer = page.getByRole("dialog");
  await expect(viewer).toHaveAttribute("aria-label", "Media 2 / 5");
  await viewer.getByRole("button", { name: "Next media" }).click();
  await expect(viewer).toHaveAttribute("aria-label", "Media 3 / 5");
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(card).toBeVisible();
  await page.reload();
  await expect(
    page
      .locator("article.post-card")
      .filter({ hasText: text })
      .locator(".media-cell"),
  ).toHaveCount(4);
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});
