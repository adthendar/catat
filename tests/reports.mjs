import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".dev", { recursive: true });
const b = await chromium.launch({ channel: "msedge" }),
  p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(5000);
const root = "http://127.0.0.1:54800";
const api = async (path, data) => {
  const r = await p.request.fetch(root + "/api/" + path, {
    method: data ? "POST" : "GET",
    data,
  });
  assert(r.ok(), await r.text());
  return r.json();
};
const click = async (name) => {
  await p.getByRole("button", { name, exact: true }).first().click();
  await p.waitForTimeout(400);
};
const fill = (name, val) =>
  p
    .locator("[name=" + name + "]")
    .first()
    .fill(String(val));
const shot = async (name) => p.screenshot({ path: ".dev/" + name + ".png" });
try {
  await api("auth/register", {
    email: randomUUID() + "@example.test",
    name: "Rara",
    password: randomUUID(),
  });
  const { spaces, today } = await api("me"),
    path = "space/" + spaces[0].id;
  const id = randomUUID();
  await api(path, {
    requestId: id,
    c: {
      type: "wallet",
      kind: "Bank",
      logo: "bca",
      name: "BCA",
      opening: 4000000,
    },
  });

  const write = async (c) => {
    const requestId = randomUUID();
    await api(path, { requestId, c });
    return requestId;
  };
  const other = await write({
    type: "wallet",
    kind: "Bank",
    name: "Mandiri",
    opening: 0,
  });
  await write({
    type: "entry",
    name: "Isi pulsa",
    amount: 1000,
    category: "Pulsa",
    flow: "out",
    date: today,
    wallet: id,
  });
  await p.emulateMedia({ colorScheme: "dark" });
  await p.setViewportSize({ width: 1280, height: 1000 });
  await p.goto(root + "/app");
  await click("Insight");
  await p.locator(".netPanel").waitFor();
  await p.waitForTimeout(550);
  await shot("new-insight");
  await p.locator(".netPanel button").click();
  await p.locator(".netPanel .panelBody").getByText("Rp3.999.000").waitFor();
  await p.locator(".bars button").first().click();
  await p.waitForTimeout(400);
  await p.locator(".netPanel").scrollIntoViewIfNeeded();
  await p.locator(".netPanel").screenshot({path:".dev/net-panel.png"});
  await shot("new-assets");
  await write({
    type: "transfer",
    wallet: id,
    to: other,
    amount: 200000,
    fee: 2500,
    date: today,
  });
  await click("Dompet");
  await p.locator(".stacked>summary").first().click();
  await p.locator(".panelToggle").first().click();
  await p.getByText("Transfer keluar", { exact: false }).waitFor();
  assert.match(await p.locator(".ledgerPanel").first().innerText(), /202[0-9]/);
  assert.match(await p.locator(".ledgerPanel").first().innerText(), /202.500/);
  await p.waitForTimeout(550);
  await shot("new-wallet");
  await p.locator(".stacked>summary").nth(1).click();
  await p.locator(".panelToggle").nth(1).click();
  await p.getByText("Transfer masuk", { exact: false }).waitFor();
  assert.match(await p.locator(".ledgerPanel").nth(1).innerText(), /200.000/);
  for (const width of [320, 390, 950]) {
    await p.setViewportSize({ width, height: 850 });
    await p.waitForTimeout(350);
    assert(
      await p
        .locator("article")
        .evaluate((a) => a.scrollWidth <= a.clientWidth + 1),
    );
  }
  await p.setViewportSize({ width: 390, height: 850 });
  await p.locator(".ledgerPanel").first().scrollIntoViewIfNeeded();
  await p.locator(".ledgerPanel").first().screenshot({path:".dev/history-panel.png"});
  await click("Insight");
  await p.waitForTimeout(500);
  await shot("insight-phone");
  await p.emulateMedia({colorScheme:"light",reducedMotion:"reduce"});
  await click("Bulan lalu");
  await p.getByText("Belum ada pengeluaran bulan ini.").waitFor();
  await shot("empty-insight");
  console.log("PASS Insight breakdown and wallet direction");
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-400));
  await shot("err-report");
  throw e;
} finally {
  await b.close();
}