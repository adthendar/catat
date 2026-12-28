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
  for (const [flow, amount] of [
    ["in", 50000],
    ["out", 50000],
  ])
    await api(path, {
      requestId: randomUUID(),
      c: {
        type: "entry",
        name: "Pasar",
        flow,
        category: "Belanja",
        date: today,
        wallet: id,
        amount,
      },
    });
  let balance = 4000000;
  for (let i = 1; i < Number(today.slice(-2)); i += 2) {
    const amount = 5000 + ((i * 37000) % 95000),
      flow = i % 9 === 0 ? "in" : "out";
    balance += flow === "in" ? amount : -amount;
    await api(path, {
      requestId: randomUUID(),
      c: {
        type: "entry",
        name: "Contoh",
        flow,
        category: flow === "in" ? "Usaha" : "Makan",
        date: today.slice(0, 8) + String(i).padStart(2, "0"),
        wallet: id,
        amount,
      },
    });
  }
  await api(path, {
    requestId: randomUUID(),
    c: {
      type: "schedule",
      name: "Listrik",
      category: "Tagihan",
      flow: "out",
      repeat: "once",
      due: today,
      wallet: id,
      amount: 100000,
    },
  });
  await p.goto(root + "/app");
  await click("Kalender");
  const selected = p.locator(".heatDay[aria-pressed=true]");
  assert.match(
    await selected.getAttribute("aria-label"),
    /Keluar Rp50.000 Masuk Rp50.000/,
  );
  await p.locator(".recap summary").click();
  await p.locator(".deadline").waitFor();
  await shot("heat");
  await click("Catet");
  await fill("name", "Bakso");
  await fill("amount", 15000);
  await click("Hitung Nominal");
  await p.getByLabel("Nilai kedua").fill("5000");
  await shot("calculator");
  await click("Pakai hasil");
  assert.equal(await p.locator("[name=amount]").inputValue(), "20.000");
  await click("Simpan");
  assert.equal((await api(path)).wallets[0].balance, balance - 20000);
  await click("Beranda");
  await click("Kilat");
  await p
    .getByPlaceholder("Bakso 15rb pakai GoPay")
    .fill("Bakso 15rb, es teh 5rb pakai BCA");
  await click("Periksa dulu");
  assert.equal(await p.locator("[name=amount]").inputValue(), "20.000");
  assert.equal((await api(path)).wallets[0].balance, balance - 20000);
  console.log("PASS mixed flows, due, calculator and combined draft");
} catch (e) {
  await shot("heat-error");
  throw e;
} finally {
  await b.close();
}
