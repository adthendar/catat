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
  await p.goto(root + "/app");
  await click("Kilat");
  await fillQuick();
  async function fillQuick() {
    await p
      .getByPlaceholder("Bakso 15rb pakai GoPay")
      .fill("Bakso 15rb pakai BCA");
    await click("Periksa dulu");
    await shot("kilat");
    await click("Catat sekarang");
  }
  assert.equal((await api(path)).wallets[0].balance, 3985000);
  await click("Beranda");
  await click("Riwayat");
  await p.locator(".line summary").first().click();
  await click("Koreksi");
  await fill("amount", 25000);
  await click("Simpan koreksi");
  assert.equal((await api(path)).wallets[0].balance, 3975000);
  await click("Beranda");
  await click("Budget");
  await click("Atur anggaran");
  await fill("amount", 100000);
  await fill("category", "Makan");
  await click("Simpan");
  await shot("budget");
  assert.equal((await api(path)).forecast.budgets[0].spent, 25000);
  await click("Beranda");
  await click("Tagihan");
  await click("Jadwalkan transaksi");
  await fill("amount", 250000);
  await fill("name", "Internet");
  await click("Simpan");
  await p.locator(".deck summary").first().click();
  await shot("jadwal");
  await fill("amount", 100000);
  await click("Sudah dibayar");
  assert.equal((await api(path)).schedules[0].paid, 100000);
  await click("Beranda");
  await click("Utang");
  await click("Tambah catatan");
  await fill("owner", "Budi");
  await fill("name", "Buku");
  await fill("amount", 20000);
  await click("Simpan");
  assert.equal((await api(path)).debts[0].left, 20000);
  await click("Beranda");
  await p.locator(".daily").click();
  await click("Atur gajian");
  await fill("payday", 25);
  await fill("floor", 500000);
  await click("Simpan");
  await shot("rencana");
  assert.equal((await api(path)).settings.payday, 25);
  await click("Insight");
  await p.locator(".trends").waitFor();
  assert.equal(await p.locator(".bars button").count(), 6);
  await p.locator(".trends").scrollIntoViewIfNeeded();
  await shot("trends");
  await click("Bulan lalu");
  await click("Beranda");
  await click("Catet");
  assert.equal(await p.locator("[name=date]").inputValue(), today);
  await fill("amount", 120000);
  await fill("name", "Pasar");
  await p.getByText("Metode bayar & bagi kategori").click();
  await p.getByRole("combobox", { name: "Metode" }).click();
  await p.getByRole("option", { name: "QRIS" }).click();
  await p.getByText("Bagi ke dua kategori").click();
  await fill("second", "Peralatan");
  await fill("splitAmount", 40000);
  await shot("qris");
  const before = (await api(path)).wallets[0].balance;
  await click("Simpan");
  const after = await api(path);
  assert.equal(after.wallets[0].balance, before - 120000);
  assert.deepEqual(
    after.rows.filter((r) => r.method === "QRIS").map((r) => r.amount),
    [-40000, -80000],
  );
  console.log(
    "PASS QRIS split, quick entry, revisions, budget, recurring partial bill, lending, payday, dates",
  );
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-550));
  await shot("planner-error");
  throw e;
} finally {
  await b.close();
}
