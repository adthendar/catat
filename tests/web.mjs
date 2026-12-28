import { mkdirSync } from "node:fs";
mkdirSync(".dev", { recursive: true });
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const b = await chromium.launch({ channel: "msedge" });
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", (e) => console.error(e));
  page.setDefaultTimeout(5000);
  await page.goto("http://127.0.0.1:54800/");
  const login = page.getByRole("link", { name: "Masuk", exact: true }).first();
  await page.waitForTimeout(400);
  assert(
    await login.evaluate(
      (e) => e.getBoundingClientRect().right <= window.innerWidth,
    ),
  );
  await login.click();
  const click = (s) =>
    page.getByRole("button", { name: s, exact: true }).first().click();
  const fill = (k, v) => page.locator("[name=" + k + "]").fill(v);
  await page.getByText("Belum punya akun? Daftar").click();
  await fill("name", "Ayah");
  await fill("email", randomUUID() + "@example.test");
  await fill("password", randomUUID());
  await click("Buat akun");
  await page.getByText("Tambah dompet pertama").click();
  await fill("name", "BCA");
  await fill("opening", "3500000");
  await click("Simpan");
  await page.getByText("Rp3.500.000", { exact: true }).first().waitFor();
  await click("Catet");
  await fill("name", "Makan siang");
  await fill("amount", "25000");
  await click("Simpan");
  await page.getByText("Makan siang").waitFor();
  await page.reload();
  await page.getByText("Makan siang").waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: ".dev/home.png" });
  await click("Tabungan");
  await click("Buat tujuan");
  await fill("name", "Beli HP");
  await fill("target", "3000000");
  await click("Simpan");
  await page.locator(".stacked>summary").first().click();
  await click("Sisihkan");
  await fill("amount", "500000");
  await click("Simpan");
  await page.getByText("Rp500.000", { exact: true }).first().waitFor();
  await click("Beranda");
  await page.getByText("Bebas Rp2.975.000").waitFor();
  assert(
    await page.evaluate(
      () =>
        document.querySelector("article").scrollWidth ===
        document.querySelector("article").clientWidth,
    ),
  );
  await click("Transfer");
  await fill("recipient", "Rani");
  await fill("fee", "1000");
  await fill("amount", "10000");
  await click("Simpan");
  await page.getByText("Kirim ke Rani", { exact: true }).waitFor();
  await page.getByText("Biaya kirim ke Rani", { exact: true }).waitFor();
  await page.getByText("Bebas Rp2.964.000").waitFor();
  console.log(
    "PASS landing, registration, wallet, expense, reload, savings and named transfer",
  );
} finally {
  await b.close();
}
