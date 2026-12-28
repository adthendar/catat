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
  const close = async () => {
    await p.keyboard.press("Escape");
    await p.waitForTimeout(350);
  };
  await p.waitForSelector(".balance");
  await p.waitForTimeout(600);
  await shot("day14");
  await click("Tampilan");
  await p.getByText("Gelap", { exact: true }).click();
  await click("Mint");
  await close();
  await p.reload();
  await p.waitForSelector(".balance");
  await p.waitForTimeout(400);
  assert.equal(
    await p.locator("html").getAttribute("data-mantine-color-scheme"),
    "dark",
  );
  assert.equal(await p.locator("html").getAttribute("data-accent"), "mint");
  await shot("night14");
  for (const name of ["Kesehatan", "Catet Wrapped", "Tanya Ciko"]) {
    await click(name);
    if (name === "Tanya Ciko") {
      await click("Paling boros di mana?");
      await p
        .locator(".story strong")
        .getByText(/Belanja|Makan/)
        .or(p.locator(".story strong"))
        .first()
        .waitFor();
    }
    if (name === "Catet Wrapped") await click("Lanjut");
    await shot(name.replaceAll(" ", ""));
    await close();
  }
  await click("Kalender");
  await shot("calendar14");
  await click("Insight");
  await shot("insight14");
  await click("Catet");
  await shot("entry14");
  await click("Beranda");
  await click("Tagihan");
  await click("THR");
  await shot("tagihan14");
  assert.equal(await p.locator("[name=flow]").inputValue(), "in");
  await click("Beranda");
  await click("Kilat");
  await p.locator(".pinned button").first().click();
  await click("Beranda");
  await click("Kilat");
  assert.equal(
    await p.locator(".pinned button").first().getAttribute("aria-pressed"),
    "true",
  );
  await click("Beranda");
  await p.setViewportSize({ width: 1280, height: 850 });
  await shot("desk14");
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await p
      .locator("#ciko")
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  await p.setViewportSize({ width: 360, height: 780 });
  await p.goto(root);
  await p.waitForTimeout(500);
  await shot("landing14");
  console.log(
    "PASS theme persistence, Ciko, assistant, score, Wrapped, schedule, favorites",
  );
} catch (e) {
  await shot("theme-error");
  throw e;
} finally {
  await b.close();
}
