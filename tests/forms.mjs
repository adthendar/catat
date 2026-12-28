import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
mkdirSync(".dev", { recursive: true });
const b = await chromium.launch({ channel: "msedge" });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
try {
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => console.error(e));
  const click = (s) =>
    p.getByRole("button", { name: s, exact: true }).first().click();
  const fill = (k, v) => p.locator('[name="' + k + '"]').fill(v);
  const shot = async (name) => {
    await p.waitForTimeout(420);
    await p.screenshot({ path: ".dev/" + name + ".png" });
  };
  await p.goto("http://127.0.0.1:54800/app");
  await click("Belum punya akun? Daftar");
  await fill("name", "Ibu");
  await fill("email", randomUUID() + "@example.test");
  await fill("password", randomUUID());
  await shot("login");
  await click("Buat akun");
  await p.getByText("Tambah dompet pertama").click();
  await click("BCA");
  assert.equal(await p.locator("input[name=name]").inputValue(), "BCA");
  await fill("opening", "1000000");
  await shot("banks");
  assert.equal(await p.locator(".brand-grid img").count(), 10);
  assert(
    await p
      .locator(".brand-grid img")
      .evaluateAll((imgs) => imgs.every((x) => x.naturalWidth > 0)),
  );
  await click("Simpan");
  await p.getByText("Rp1.000.000", { exact: true }).first().waitFor();
  await click("Catet");
  await fill("name", "Iuran Jumat");
  await fill("amount", "15000");
  await shot("entry");
  await click("Buat kategori");
  await p.getByRole("dialog").waitFor();
  await p.waitForTimeout(350);
  const bounds = await p.getByRole("dialog").boundingBox();
  assert(bounds.x >= 0 && bounds.x + bounds.width <= 390);
  await p.getByPlaceholder("Pengajian", { exact: true }).fill("Pengajian Jumat");
  await shot("category");
  await click("Simpan kategori");
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await p.locator(".mantine-DatePickerInput-input").click();
  await shot("dates");
  await p
    .locator(
      ".mantine-DatePickerInput-day:not([data-disabled]):not([data-outside])",
    )
    .first()
    .click();
  await p.waitForTimeout(350);
  assert.equal(
    await p.locator("input[name=category]").inputValue(),
    "Pengajian Jumat",
  );
  await click("Simpan");
  await p.getByText("Iuran Jumat").waitFor();
  await p.reload();
  await click("Insight");
  await p.getByText("Pengajian Jumat", { exact: true }).waitFor();
  await click("Dompet");
  await p.locator('.wallet-title img[src="/logos/bca.svg"]').waitFor();
  await click("Tambah dompet");
  await p.locator("input[type=file]").setInputFiles(".dev/login.png");
  await p.locator('.logo-tools img[src^="data:image/"]').waitFor();
  await fill("name", "Bank lokal");
  await click("Simpan");
  await p.getByText("Bank lokal", { exact: true }).waitFor();
  await p.reload();
  await click("Dompet");
  await p.locator('.wallet-title img[src^="data:image/"]').waitFor();
  await click("Catet");
  await p.getByLabel("Kategori", { exact: false }).first().click();
  await p.getByRole("option", { name: "Pengajian Jumat" }).waitFor();
  await p.keyboard.press("Escape");
  await p.getByText("Pemasukan", { exact: true }).click();
  await p.getByLabel("Kategori", { exact: false }).first().click();
  await p.getByRole("option", { name: "Gaji" }).waitFor();
  assert.equal(await p.getByRole("option", { name: "Pengajian Jumat" }).count(), 0);
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 1280, height: 900 });
  await click("Dompet");
  await p.locator(".stacked>summary").last().click(); await click("Hapus");
  await p.getByRole("dialog").getByText("Batal").click();
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await click("Tambah dompet");
  await p.getByText("E-money", { exact: true }).click();
  await click("GoPay");
  await shot("digital");
  assert.equal(await p.locator(".brand-grid img").count(), 9);
  assert(
    await p
      .locator(".brand-grid img")
      .evaluateAll((items) => items.every((el) => el.naturalWidth > 0)),
  );
  await click("Simpan");
  await p.locator('.wallet-title img[src="/logos/gopay.svg"]').waitFor();
  console.log(
    "PASS bank preset, uploaded logo, persisted category, calendar and insight",
  );
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-400));
  await p.screenshot({ path: ".dev/fail.png" });
  throw e;
} finally {
  await b.close();
}
