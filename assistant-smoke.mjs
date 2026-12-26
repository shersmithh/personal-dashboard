import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(5000);
  const requests = [];
  let changes = [
    { kind: "Expense", ref: null, values: { title: "Lunch", amount: "25" } },
    { kind: "Task", ref: null, values: { title: "Call Sam" } },
    {
      kind: "Event",
      ref: null,
      values: { title: "Team meeting", time: "14:00" },
    },
  ];
  await p.route("**/api/aster", (r) => {
    const body = r.request().postDataJSON();
    requests.push(body);
    return r.fulfill({
      json: {
        output:
          body.mode === "transcribe"
            ? "Add lunch and team meeting and call Sam"
            : JSON.stringify({ answer: "Review suggestions", changes }),
      },
    });
  });
  await p.goto(process.env.SMOKE_URL || "http://127.0.0.1:3000");
  await p.getByLabel("Voice command", { exact: true }).click();
  const click = (s) => p.getByText(s, { exact: true }).first().click();
  await p.getByText("Stop & transcribe").waitFor();
  await p.waitForTimeout(900);
  await click("Stop & transcribe");
  await p.getByText("Save reviewed changes (3)").waitFor();
  assert.deepEqual(
    requests.map((x) => x.mode),
    ["transcribe", "assistant"],
  );
  assert.deepEqual(requests[1].context.rows, []);
  assert.equal(await p.locator(".prioritiesOS .box").count(), 0);
  p.on("dialog", (d) => d.accept());
  await click("Save reviewed changes (3)");
  await p.locator(".prioritiesOS .box").waitFor();
  await p.reload();
  await p.locator(".askOS button").first().click();
  const send = async () => {
    await p.getByLabel("Spoken command").fill("Change Lunch to 29");
    await click("Send to Nexus");
  };
  changes = [{ kind: "Expense", ref: 1, values: { amount: "29" } }];
  await send();
  await p.getByText(/couldn’t verify/).waitFor();
  assert.deepEqual(requests.at(-1).context.rows, []);
  await p.locator(".unified summary").first().click();
  await p.locator(".shareOptions").getByText("Finance").click();
  await send();
  await p.getByText("Save reviewed changes (1)").waitFor();
  assert.deepEqual(
    requests.at(-1).context.rows.map((r) => r.kind),
    ["Expense"],
  );
  await click("Save reviewed changes (1)");
  await p.locator(".spendingOS").getByText("$29.00").waitFor();
  console.log("Voice, review, persistence and scoped edits passed");
} finally {
  await browser.close();
}
