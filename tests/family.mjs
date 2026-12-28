import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  const account = async (name) => {
    const p = await b.newPage({ viewport: { width: 390, height: 850 } });
    p.setDefaultTimeout(6600);
    await p.goto("http://127.0.0.1:54800/app");
    const click = (s) =>
      p.getByRole("button", { name: s, exact: true }).first().click();
    const fill = (k, v) => p.locator("[name=" + k + "]").fill(v);
    await click("Belum punya akun? Daftar");
    await fill("name", name);
    await fill("email", randomUUID() + "@example.test");
    await fill("password", randomUUID());
    await click("Buat akun");
    await click("Keluarga");
    return { click, fill, p };
  };
  const a = await account("Ayah");
  await a.fill("name", "Rumah");
  await a.click("Buat keluarga");
  await a.click("Keluarga");
  await a.click("Undang pasangan");
  const code = await a.p
    .locator("article p")
    .filter({ hasText: "Kode sekali pakai" })
    .locator("strong")
    .innerText();
  assert.equal(code.length, 24);
  const m = await account("Ibu");
  await m.fill("code", code);
  await m.click("Gabung keluarga");
  await m.p.getByText("Saldo keluarga").waitFor();
  await a.click("Beranda");
  await a.p.getByText("Tambah dompet pertama").click();
  await a.fill("name", "Uang bersama");
  await a.fill("opening", "750000");
  await a.click("Simpan");
  await m.p.getByText("Rp750.000", { exact: true }).first().waitFor();
  await m.click("Catet");
  await m.fill("name", "Bubur ayam");
  await m.fill("amount", "20000");
  await m.click("Simpan");
  await a.p.getByText("Bubur ayam").waitFor();
  await a.p.getByText("Rp730.000", { exact: true }).first().waitFor();
  await a.click("Titip Bayar");
  await a.click("Tambah penitip");
  await a.fill("owner", "Bu Sari");
  await a.fill("name", "Seragam");
  await a.fill("target", "150000");
  await a.fill("daily", "50000");
  await a.click("Simpan");
  await a.p.locator(".stacked>summary").first().click();
  await a.click("Cicil");
  await a.click("Simpan");
  await a.p.getByText("Rp50.000", { exact: true }).first().waitFor();
  assert.equal(
    await a.p.getByRole("button", { name: "Bayar", exact: true }).count(),
    0,
  );
  await a.click("Beranda");
  await a.p.getByText("Rp730.000", { exact: true }).first().waitFor();
  await a.click("Keluarga");
  await a.p
    .locator(".shared strong")
    .getByText("Rp730.000", { exact: true })
    .or(a.p.locator(".shared strong").filter({ hasText: "Rp730.000" }))
    .first()
    .waitFor();
  await a.p.locator(".shared").scrollIntoViewIfNeeded();
  await a.p.waitForTimeout(400);
  await a.p.screenshot({ path: ".dev/family14.png" });
  await a.p
    .getByRole("button", { name: /^Pribadi/ })
    .first()
    .click();
  await a.p.getByText("Saldo pribadi").waitFor();
  assert.equal(await a.p.getByText("Bubur ayam").count(), 0);
  console.log(
    "PASS two independent browsers: invite, live balance, trust, private space",
  );
} finally {
  await b.close();
}
