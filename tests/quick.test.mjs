import test from "node:test";
import assert from "node:assert/strict";
import { quickAmount as amount } from "../apps/web/app/quickAmount.ts";
test("Harga eksplisit, jumlah barang dan nominal ambigu", () => {
  assert.equal(amount("Bakso 15rb, es teh 5rb pakai GoPay"), 20000);
  assert.equal(amount("2 kopi Rp15.000"), 15000);
  assert.equal(amount("gaji 2,5jt"), 2500000);
  assert.equal(amount("5000"), 5000);
  assert.equal(amount("Rp5.000 saldo Rp30.000"), 0);
  assert.equal(amount("15rb dan 5000"), 0);
  assert.equal(amount("10rb + 5rb total 15rb"), 0);
});
