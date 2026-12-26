import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(6000);
  const label = (name) => p.getByLabel(name, { exact: true });
  const button = (name) => p.getByRole("button", { name, exact: true }).click();
  async function notes() {
    await button("Menu");
    await p.locator("aside").getByText("Notes", { exact: true }).click();
  }
  await p.goto(process.env.SMOKE_URL || "http://127.0.0.1:4390");
  await notes();
  await button("New Note");
  await label("title").fill("Weekend");
  await label("Note body").fill("Trip");
  await label("Note body").selectText();
  await button("Bold");
  await button("Preview");
  await p.locator(".noteRead strong").getByText("Trip").waitFor();
  await button("Write");
  await button("Checklist");
  await label("Checklist item 1").fill("Cable");
  await label("Checklist item 1").press("Enter");
  await label("Checklist item 2").fill("Cable");
  await label("Complete item 2").check();
  await p
    .locator(".noteEdit input[type=file]")
    .setInputFiles(["public/aster-180.png", "public/aster-192.png"]);
  await label("Remove aster-192.png").waitFor();
  await label("tags").fill("Travel, Summer");
  await label("folder").fill("Trips");
  await p.locator("dialog").evaluate((d) => (d.scrollTop = 0));
  await p.screenshot({ path: "/tmp/notes-editor.png" });
  assert.ok(
    await p
      .locator("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  );
  await button("Save Note");
  await p.locator(".noteRow").waitFor();
  await p.reload();
  await notes();
  await label("Notes tag").selectOption("travel");
  await label("Notes folder").selectOption("Trips");
  await p.locator(".noteRow").getByText("Weekend").click();
  assert.equal(await label("Note body").inputValue(), "**Trip**");
  assert.equal(await label("Complete item 1").isChecked(), false);
  assert.equal(await label("Complete item 2").isChecked(), true);
  assert.equal(await p.locator(".noteEdit a[download]").count(), 2);
  await button("Remove aster-192.png");
  await button("Remove item 1");
  await button("Save Note");
  await p.locator(".noteRow").getByText("Weekend").click();
  assert.ok(await label("Complete item 1").isChecked());
  assert.equal(await p.locator(".noteEdit a[download]").count(), 1);
  console.log("Notes checks passed");
} finally {
  await browser.close();
}
