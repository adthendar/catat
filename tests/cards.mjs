import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(6000);
  const base = "http://127.0.0.1:54800";
  const api = async (path, data) => {
    const response = await page.request.fetch(base + "/api/" + path, {
      method: data ? "POST" : "GET",
      data,
    });
    assert(response.ok(), path + " " + response.status());
    return response.json();
  };
  await api("auth/register", {
    name: "Dina",
    email: randomUUID() + "@example.test",
    password: randomUUID(),
  });
  const { today, spaces } = await api("me");
  const send = (c, requestId = randomUUID()) =>
    api("space/" + spaces[0].id, { c, requestId });
  const examples = [
    ["Gas LPG", "Ibu", 0, 23000],
    ["Paket Data XL", "Ika", 13, 100000],
    ["BPJS Kesehatan", "Bu Sari", 3, 450000],
    ["Langganan film", "Pak Ali", 11, 186000],
    ["Listrik PLN", "Ayah", 14, 228000],
    ["IndiHome", "Budi", 13, 274000],
  ];
  for (const [name, owner, days, amount] of examples) {
    const d = new Date(today),
      plan = randomUUID();
    d.setUTCDate(d.getUTCDate() + days);
    await send(
      {
        type: "trust",
        name,
        owner,
        due: d.toISOString().slice(0, 10),
        target: amount,
        daily: 10000,
      },
      plan,
    );
    await send({ type: "deposit", amount, plan });
    if (!days) await send({ type: "return", amount, plan });
  }
  await page.goto(base + "/app");
  await page.getByRole("button", { name: "Titip Bayar" }).click();
  const cards = page.locator(".deck > details");
  await cards.first().waitFor();
  assert.equal(await cards.count(), examples.length);
  assert.match(await cards.first().innerText(), /3 hari lagi/);
  assert.match(await cards.last().innerText(), /Selesai/);
  assert(await cards.last().evaluate((e) => e.classList.contains("completed")));
  mkdirSync(".dev", { recursive: true });
  await page.waitForTimeout(650);
  await page.screenshot({ path: ".dev/titip-bayar.png" });
  await cards.first().locator(":scope > summary").click();
  await cards.first().getByText("Riwayat", { exact: true }).click();
  await cards
    .first()
    .getByText(/Terima dari Bu Sari/)
    .waitFor();
  for (const width of [320, 360, 390, 780, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page
        .locator("article,.stacked,.stacked summary")
        .evaluateAll((els) => els.every((e) => e.scrollWidth <= e.clientWidth)),
      "Overflow at " + width,
    );
  }
  console.log(
    "PASS stacked cards, due dates, completed items, history and 5 viewport widths",
  );
} finally {
  await browser.close();
}
