import { expect, test } from "@playwright/test";

test("capture portfolio screenshots", async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.goto("/moment-graph/");
  await page.getByTestId("load-example").click();
  await expect(page.getByTestId("graph-title")).toHaveValue(/Mineral output/);
  await page.getByTestId("show-all").click();
  await expect(page.getByTestId("bubble").first()).toBeVisible();
  await page.getByTestId("mode-view").click();
  if (info.project.name === "mobile") {
    await page.getByTestId("moment-chip").first().click();
    await page.locator(".stage").evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.screenshot({ path: "docs/screenshots/graph-mobile.png" });
    return;
  }
  await page.locator(".stage").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: "docs/screenshots/graph-bubbles.png" });
  await page.getByTestId("mode-creator").click();
  await page.getByTestId("creator-tools").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: "docs/screenshots/graph-creator.png" });
  await page.goto("/moment-graph/#/");
  await expect(page.getByTestId("graph-card")).toBeVisible();
  await page.screenshot({ path: "docs/screenshots/home.png" });
});
