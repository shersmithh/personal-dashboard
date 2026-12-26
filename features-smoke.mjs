import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(4000);
  const calls = [];
  await p.route("**/api/aster", (r) => {
    const body = r.request().postDataJSON();
    calls.push(body);
    return r.fulfill({
      json: {
        tokens: 42,
        output: JSON.stringify(
          body.mode === "receipt"
            ? {
                title: "Grocer",
                amount: "12.34",
                category: "Food",
                currency: "USD",
              }
            : { answer: "Example", changes: [] },
        ),
      },
    });
  });
  await p.goto(process.env.SMOKE_URL || "http://127.0.0.1:4334");
  const click = (s) => p.getByText(s, { exact: true }).first().click();
  await p
    .getByText(/Daily briefing/)
    .first()
    .waitFor();
  await click("Add your first task");
  await p.getByLabel("Due date").waitFor();
  const subtasks = p.getByLabel("Subtasks · one per line");
  assert.equal(await subtasks.isVisible(), false);
  await click("More options");
  await subtasks.fill("Pick up supplies");
  await click("More options");
  await p.getByLabel("title", { exact: true }).fill("Plan weekend");
  await click("Save Task");
  await p.locator("dialog").waitFor({ state: "detached" });
  await click("Plan weekend");
  await click("More options");
  assert.equal(await subtasks.inputValue(), "Pick up supplies");
  await p.keyboard.press("Escape");
  await p.locator(".askOS button").first().click();
  await p.locator(".unified summary").first().click();
  await p.locator(".shareOptions").getByText("Finance").click();
  await p.getByLabel("Remember access on this device").check();
  for (const [i, q] of ["How much?", "And last month?"].entries()) {
    await p.getByLabel("Spoken command").fill(q);
    await click("Send to Nexus");
    await p.getByText("Conversation · " + (i + 1) + " recent turns").waitFor();
  }
  assert.equal(calls[1].context.history.length, 1);
  await p.reload();
  await p.locator(".askOS button").first().click();
  await p.getByText("Share records · Finance").waitFor();
  await p.reload();
  await p.locator(".spendingOS").click();
  await p.getByText("Month-end forecast").waitFor();
  for (const label of ["Records", "Reports", "Summary"]) {
    await p.locator(".sectionSwitch").getByText(label).click();
    await p
      .getByText(
        {
          Records: "CSV tools",
          Reports: "Spending breakdown",
          Summary: "Month-end forecast",
        }[label],
        { exact: true },
      )
      .first()
      .waitFor();
  }
  await p.locator(".sectionSwitch").getByText("Records").click();
  assert.equal(
    await p.getByText("Export CSV", { exact: true }).isVisible(),
    false,
  );
  await click("CSV tools");
  await p.getByText("Export CSV", { exact: true }).waitFor();
  await p.locator(".sectionSwitch").getByText("Summary").click();
  await click("Scan receipt");
  await p.getByLabel("Receipt photo").setInputFiles("public/aster-192.png");
  const amount = p.getByLabel("Amount", { exact: true });
  await amount.waitFor();
  assert.equal(await amount.inputValue(), "12.34");
  assert.ok(calls[2].photo.startsWith("/9j"));
  const account = p.getByLabel("Account name");
  assert.equal(await account.isVisible(), false);
  await click("More options");
  await account.fill("Checking");
  let confirmations = 0;
  p.on("dialog", async (dialog) => {
    confirmations++;
    await dialog.accept();
  });
  await click("Save Expense");
  await p.locator("dialog").waitFor({ state: "detached" });
  assert.equal(confirmations, 0);
  await p.getByLabel("Menu", { exact: true }).click();
  await p.locator("aside").getByText("Settings", { exact: true }).click();
  await p.locator(".sectionSwitch").getByText("System").click();
  await p.getByText(/126 reported tokens/).waitFor();
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.getByText("Push notifications", { exact: true }).first().waitFor();
  await p.goto(new URL("/receipt.html", p.url()).href);
  await p.getByLabel("Receipt photo").waitFor();
  console.log("Assistant follow-up, access, receipt review and usage passed");
} finally {
  await browser.close();
}
