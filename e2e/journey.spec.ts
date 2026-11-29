import { expect, test, type Page } from "@playwright/test";

function iso(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function addPoint(page: Page, date: string, series: string, value: string) {
  await page.getByTestId("draft-date").fill(date);
  await page.getByTestId("draft-series").selectOption({ label: series });
  await page.getByTestId("draft-value").fill(value);
  await page.getByTestId("add-point").click();
}

test("creates a graph, marks a moment, and still opens offline", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/moment-graph/");
  await expect(page.getByTestId("app-ready")).toBeVisible();
  await page.getByTestId("create-graph").click();
  await page.getByTestId("graph-title").fill("North line");

  await page.getByTestId("add-series").click();
  await page.getByTestId("add-series").click();
  await page.getByTestId("series-name").nth(0).fill("Alpha");
  await page.getByTestId("series-name").nth(1).fill("Beta");
  await expect(page.getByTestId("legend-item")).toHaveCount(2);

  await addPoint(page, iso(-300), "Alpha", "10");
  await addPoint(page, iso(-20), "Alpha", "18");
  await addPoint(page, iso(30), "Alpha", "22");
  await addPoint(page, iso(-300), "Beta", "4");
  await addPoint(page, iso(-20), "Beta", "9");

  await page.getByTestId("point-hit").first().click();
  await page.getByTestId("marker-shape-star").click();
  await page.getByTestId("bubble-title").fill("A quiet peak");
  await page.getByTestId("bubble-body").fill("The line held.");
  await expect(page.getByTestId("bubble")).toContainText("A quiet peak");
  await expect(page.getByTestId("details")).toContainText("A quiet peak");

  const connector = page.getByTestId("connector");
  const bubble = page.getByTestId("bubble");
  await bubble.scrollIntoViewIfNeeded();
  await expect(connector).toBeVisible();
  const beforeX = Number(await connector.getAttribute("x1"));
  const beforeY = Number(await connector.getAttribute("y1"));
  const box = await bubble.boundingBox();
  if (!box) throw new Error("Bubble has no box.");
  await page.mouse.move(box.x + 36, box.y + 24);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 90, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => {
    const x = Number(await connector.getAttribute("x1"));
    const y = Number(await connector.getAttribute("y1"));
    return Math.hypot(x - beforeX, y - beforeY);
  }).toBeGreaterThan(20);

  await page.getByTestId("mode-view").click();
  await expect(page.getByTestId("creator-tools")).toHaveCount(0);
  await expect(page.getByTestId("bubble")).toBeVisible();

  await page.getByTestId("range-1Y").click();
  await expect(page.getByTestId("details-kicker")).toHaveText("1 year ago");
  await expect(page.getByTestId("bubble")).toHaveCount(0);

  await page.getByTestId("show-all").click();
  await expect(page.getByTestId("bubble")).toHaveCount(1);
  await page.getByTestId("moment-chip").click();
  await expect(page.getByTestId("details")).toContainText("A quiet peak");

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByTestId("app-ready")).toBeVisible();
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByTestId("app-ready")).toBeVisible();
  await expect(page.getByTestId("graph-title")).toHaveValue("North line");
  expect(errors, errors.join("\n")).toEqual([]);
});
