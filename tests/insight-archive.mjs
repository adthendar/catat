import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
mkdirSync(".dev", { recursive: true });
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
try {
  p.setDefaultTimeout(6000);
  const api = async (path, body, status = body ? 201 : 200) => {
    const r = await p.request.fetch("http://127.0.0.1:54800/api/" + path, {
      method: body ? "POST" : "GET",
      data: body,
    });
    assert.equal(r.status(), status);
    return r.json();
  };
  await api("auth/register", {
    name: "Ibu",
    email: randomUUID() + "@example.test",
    password: randomUUID(),
  });
  const { today, spaces } = await api("me"),
    path = "space/" + spaces[0].id;
  const send = async (c, status) => {
    const requestId = randomUUID();
    await api(path, { requestId, c }, status);
    return requestId;
  };
  const wallet = await send({
    type: "wallet",
    kind: "Bank",
    logo: "bca",
    name: "BCA lama",
    opening: 1900000,
  });
  const [y, m] = today.split("-").map(Number);
  const old = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
  const out = {
    type: "entry",
    flow: "out",
    wallet,
    date: today,
    name: "Uji",
    amount: 1000000,
    category: "Belanja",
  };
  await send({ ...out, date: old });
  for (const [category, amount] of [
    ["Makan", 400000],
    ["Transportasi", 250000],
    ["Pengajian", 150000],
    ["Pulsa", 100000],
  ])
    await send({ ...out, name: category, amount, category });
  await p.goto("http://127.0.0.1:54800/app");
  const click = (s) =>
    p.getByRole("button", { name: s, exact: true }).first().click();
  await click("Dompet");
  await p.locator(".stacked>summary").first().click(); await click("Arsipkan");
  await p.getByRole("dialog").getByRole("button", { name: "Arsipkan" }).click();
  await p.getByText("Arsip dompet (1)").waitFor();
  await send(out, 400);
  await p.reload();
  await click("Dompet");
  await p.getByText("Arsip dompet (1)").click();
  await p.locator(".archive").getByText("Riwayat").click();
  await p.getByText("Pengajian", { exact: true }).waitFor();
  await p.screenshot({ path: ".dev/arsip.png" });
  await click("Insight");
  await p.locator(".ring-text").getByText("Rp900.000", { exact: true }).waitFor();
  assert.equal(await p.locator(".spending-ring svg path").count(), 4);
  await p.getByText(/10% turun/).waitFor();
  await p.waitForTimeout(480);
  await p.screenshot({ path: ".dev/insight.png" });
  await p.getByText("Pengajian", { exact: true }).click();
  await p
    .locator(".ring-text")
    .getByText("Rp150.000", { exact: true })
    .waitFor();
  await click("Bulan lalu");
  await p
    .locator(".ring-text")
    .getByText("Rp1.000.000", { exact: true })
    .waitFor();
  await click("Dompet");
  await p.getByText("Arsip dompet (1)").click();
  await click("Pulihkan");
  await p.getByText("Arsip dompet (0)").waitFor();
  assert.equal((await api(path)).wallets[0].archived, false);
  await send({
    type: "entry",
    wallet,
    flow: "in",
    date: today,
    category: "Gaji",
    name: "Gaji",
    amount: 500,
  });
  console.log(
    "PASS archive, no writes while archived, history, donut chart, previous month, restore",
  );
} catch (e) {
  console.error((await p.locator("body").innerText()).slice(-450));
  throw e;
} finally {
  await b.close();
}