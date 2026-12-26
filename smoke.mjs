import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 940 },
  });
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e);
  });
  await page.goto(process.env.SMOKE_URL || "http://127.0.0.1:3000");
  const click = (text) => page.getByText(text, { exact: true }).first().click();
  await page.getByText("My overview").waitFor();
  assert.equal(await page.locator(".activityOS").count(), 0);
  assert.equal(
    await page.locator("aside").getByText("Health & Fitness").count(),
    0,
  );
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/full.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "/tmp/mobile.png" });
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null);
  await page.context().setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Voice command" }).click();
  await page.getByLabel("Spoken command").fill("I spent $25 on groceries");
  await page.locator(".review").click();
  assert.equal(
    await page.getByLabel("Amount", { exact: true }).inputValue(),
    "25",
  );
  await page.keyboard.press("Escape");
  await click("Add your first task");
  await page.getByLabel("title", { exact: true }).fill("Read review");
  await click("Save Task");
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.reload();
  await page
    .locator(".prioritiesOS")
    .getByText("Read review")
    .first()
    .waitFor();
  await page.getByLabel("Toggle Read review").click();
  await page.locator(".prioritiesOS").getByText("0 left").waitFor();
  await page.getByLabel("Toggle Read review").click();
  await page.locator(".prioritiesOS").getByText("1 left").waitFor();
  await page.locator(".prioritiesOS").getByLabel("View priorities").click();
  await page.getByText("Read review").waitFor();
  await page.getByLabel("Menu", { exact: true }).click();
  await page.locator("aside").getByText("Notes").click();
  await click("New Note");
  await page.getByLabel("title", { exact: true }).fill("Packing list");
  await page.getByLabel("folder", { exact: true }).fill("Trips");
  await page.getByTitle("Pin note").click();
  await click("Save Note");
  await click("Pinned");
  await page.getByLabel("Notes folder").selectOption("Trips");
  await page.locator(".noteRow").filter({ hasText: "Packing list" }).waitFor();
  await page.getByLabel("Menu", { exact: true }).click();
  await page.locator("aside").getByText("Overview").click();
  await page.context().setOffline(false);
  await page.setViewportSize({ width: 820, height: 1024 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: "/tmp/tablet.png" });
  await page.setViewportSize({ width: 1360, height: 940 });
  await page.getByLabel("Expand sidebar").click();
  assert.equal(
    await page.locator("aside").getByText("Goals & Habits").count(),
    0,
  );
  assert.equal(
    await page.locator("aside").getByText("Personal", { exact: true }).count(),
    0,
  );
  for (const name of [
    "Finance",
    "Productivity",
    "Calendar",
    "Notes",
    "Analytics",
    "Automations",
    "Integrations",
    "Settings",
  ]) {
    await page.locator("aside").getByText(name, { exact: true }).click();
    await page.locator("h2").filter({ hasText: name }).first().waitFor();
  }
  page.on("dialog", (dialog) => dialog.accept());
  const navigate = (name) =>
    page.locator("aside").getByText(name, { exact: true }).click();
  await navigate("Productivity");
  assert.deepEqual(
    await page
      .getByLabel("Productivity view")
      .locator("option")
      .allTextContents(),
    ["List", "Board", "Focus"],
  );
  await page
    .getByTitle(/^Open Calendar on/)
    .first()
    .click();
  await page.locator(".event").filter({ hasText: "Read review" }).click();
  await page.locator('dialog input[type="date"]').fill("2035-03-15");
  await click("Save Task");
  await page.locator("dialog").waitFor({ state: "detached" });
  await navigate("Productivity");
  await page.getByTitle("Open Calendar on 2035-03-15").click();
  await page.locator(".event").filter({ hasText: "Read review" }).waitFor();
  await navigate("Settings");
  await page.getByLabel("theme").selectOption("Light");
  await page.locator("aside").getByText("Overview").click();
  await click("More widgets");
  await click("Customize");
  await page.getByRole("button", { name: "Move down Priorities" }).click();
  await page
    .locator("article h3")
    .first()
    .filter({ hasText: "Schedule" })
    .waitFor();
  await page.keyboard.press("Escape");
  await page.reload();
  await page.locator(".light").waitFor();
  await click("More widgets");
  await page
    .locator("article h3")
    .first()
    .filter({ hasText: "Schedule" })
    .waitFor();
  assert.equal(
    await page.locator("article h3").first().innerText(),
    "Schedule",
  );
  await page.keyboard.press("Control+k");
  await page.locator("dialog input").fill("Read review");
  await page.locator("dialog").getByText("Read review").click();
  await page.getByLabel("title", { exact: true }).fill("Changed task");
  await click("Save Task");
  await page.locator("dialog").waitFor({ state: "detached" });
  await click("Changed task");
  await click("Delete");
  await page.getByText("Changed task").waitFor({ state: "detached" });
  await page.getByLabel("Expand sidebar").click();
  await page.locator("aside").getByText("Finance").click();
  await click("New Account");
  await page.getByLabel("title", { exact: true }).fill("Test account");
  await page.getByLabel("Opening balance").fill("322");
  await click("Save Account");
  await page.getByText("Test account · $322.00").waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
