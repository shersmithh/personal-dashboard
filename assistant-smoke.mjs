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
  p.setDefaultTimeout(6000);
  const requests = [];
  let transcriptionError = false;
  let changes = [
    {
      kind: "Expense",
      ref: null,
      values: { title: "Corner Market", amount: "25", category: "Groceries" },
    },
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
    if (transcriptionError && body.mode === "transcribe") {
      return r.fulfill({
        status: 502,
        json: {
          error: "Gemini Transcribe 1 is unavailable for this Google project.",
        },
      });
    }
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
  await p
    .locator(".unified")
    .getByText("category · Groceries", { exact: true })
    .waitFor();
  assert.equal(await p.locator(".prioritiesOS .box").count(), 0);
  p.on("dialog", (d) => d.accept());
  await click("Save reviewed changes (3)");
  await p.locator(".prioritiesOS .box").waitFor();
  await p.reload();
  await p.locator(".askOS button").first().click();
  const send = async () => {
    await p.getByLabel("Spoken command").fill("Change Corner Market to 29");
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
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Not allowed", "NotAllowedError"));
  });
  await p.locator(".askOS").getByLabel("Voice command").click();
  await p.getByText(/Microphone access was denied/).waitFor();
  assert.equal(
    await p.getByRole("button", { name: "Browser dictation" }).count(),
    0,
  );
  assert.equal(
    await p.getByText("On-device commands", { exact: true }).count(),
    0,
  );
  await p.getByRole("button", { name: "Record with Gemini" }).waitFor();
  await p.evaluate(() => {
    delete navigator.mediaDevices.getUserMedia;
  });
  const previousRequestCount = requests.length;
  transcriptionError = true;
  await click("Record with Gemini");
  await p.getByText("Stop & transcribe").waitFor();
  await p.waitForTimeout(900);
  await click("Stop & transcribe");
  await p
    .getByText("Gemini Transcribe 1 is unavailable for this Google project.")
    .waitFor();
  await p.getByRole("button", { name: "Record with Gemini" }).waitFor();
  assert.deepEqual(
    requests.slice(previousRequestCount).map((x) => x.mode),
    ["transcribe"],
  );
  transcriptionError = false;
  await p.getByLabel("Close", { exact: true }).click();
  await p.evaluate(() => delete localStorage.asterSharing);
  await p.locator(".askOS button").first().click();
  changes = [
    {
      kind: "Expense",
      ref: null,
      values: { title: "CORNER MARKET", amount: "18" },
    },
  ];
  await p.getByLabel("Spoken command").fill("I spent $18 at Corner Market");
  await click("Send to Nexus");
  await p
    .locator(".unified")
    .getByText("category · Groceries", { exact: true })
    .waitFor();
  assert.deepEqual(requests.at(-1).context.rows, []);
  console.log(
    "Voice, review, persistence, scoped edits, and merchant categorization passed",
  );
} finally {
  await browser.close();
}
