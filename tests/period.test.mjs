import test from "node:test";
import assert from "node:assert/strict";
import { forecast } from "../apps/api/src/forecast.ts";
import { apply, empty } from "../apps/api/src/ledger.ts";
test("Payday cutoffs and repeating bills retain month-end anchor", () => {
  const s = empty();
  const post = (c, key = "x") => apply(s, c, key, "Ibu", "2028-01-31");
  post({ type: "settings", payday: 31, floor: 0 });
  post({ type: "wallet", name: "BCA", kind: "Bank", opening: 650000 }, "w");
  post(
    {
      type: "schedule",
      flow: "out",
      category: "Tagihan",
      amount: 50000,
      wallet: "w",
      name: "Tes",
      due: "2028-01-31",
      repeat: "month",
    },
    "a",
  );
  const f = forecast(s, "2028-01-31");
  assert.equal(f.remaining, 29);
  assert.equal(f.bills, 50000);
  post({
    type: "settle",
    ref: "a",
    amount: 50000,
    due: "2028-01-31",
    date: "2028-01-31",
  });
  assert.equal(s.schedules[0].due, "2028-02-29");
  post({
    type: "settle",
    ref: "a",
    amount: 50000,
    due: "2028-02-29",
    date: "2028-02-29",
  });
  assert.equal(s.schedules[0].due, "2028-03-31");
  assert.equal(forecast(s, "2028-03-01").start, "2028-02-29");
});
test("Daily bills in safe spend, next salary excluded", () => {
  const s = empty();
  s.settings.payday = 1;
  s.schedules.push({
    amount: 10000,
    paid: 2000,
    due: "2026-12-28",
    flow: "out",
    repeat: "day",
    closed: false,
  });
  assert.equal(forecast(s, "2026-12-28").bills, 38000);
});
