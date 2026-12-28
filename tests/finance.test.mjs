import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID as uuid } from "node:crypto";
const api = async (token, path, body, status = body ? 201 : 200) => {
  const response = await fetch("http://127.0.0.1:54801/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      "x-client": "mobile",
      Authorization: "Bearer " + token,
    },
    body: body && JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data));
  return data;
};
test("Forecast, revisions, custody, family access and repayment", async () => {
  const account = async (name) =>
    (
      await api("", "auth/register", {
        email: uuid() + "@example.test",
        password: uuid(),
        name,
      })
    ).token;
  const a = await account("Ayah"),
    b = await account("Ibu"),
    me = await api(a, "me");
  await api(b, "space/" + me.spaces[0].id, null, 403);
  const { id } = await api(a, "family", { name: "Rumah" });
  const path = "space/" + id;
  await api(b, path, null, 403);
  const { code } = await api(a, path + "/invite", {});
  await api(b, "family", { code });
  await api(a, "family", { code }, 400);
  const send = async (c, t = a, status = 201, requestId = uuid()) => {
    await api(t, path, { requestId, c }, status);
    return requestId;
  };
  const read = () => api(b, path);
  const wallet = await send({
    type: "wallet",
    opening: 5000000,
    name: "BCA",
    kind: "Bank",
  });
  const entry = await send({
    type: "entry",
    flow: "out",
    amount: 200000,
    wallet,
    date: me.today,
    name: "Beras",
    category: "Makan",
  });
  const correct = {
    type: "revise",
    ref: entry,
    version: entry,
    changes: { amount: 150000, date: me.today },
  };
  const version = await send(correct);
  await send(correct, a, 400);
  assert.equal((await read()).wallets[0].balance, 4850000);
  await send({ type: "budget", category: "Makan", amount: 200000 });
  assert.equal((await read()).forecast.budgets[0].spent, 150000);
  await send({ type: "revise", ref: entry, version });
  const plan = await send({
    type: "trust",
    storage: wallet,
    owner: "Nia",
    name: "BPJS",
    daily: 50000,
    due: me.today,
    target: 500000,
  });
  await send({ type: "deposit", plan, amount: 200000, date: "2026-01-01" });
  let d = await read();
  assert.equal(d.rows[0].date, "2026-01-01");
  assert.equal(d.wallets[0].balance, 5200000);
  assert.equal(d.forecast.free, 5000000);
  await send({ type: "return", plan, amount: 200000, date: me.today });
  await send({ type: "settings", payday: 31, floor: 1000000 });
  const ref = await send({
    type: "schedule",
    name: "Air",
    wallet,
    due: me.today,
    amount: 100000,
    category: "Tagihan",
    flow: "out",
    repeat: "once",
  });
  await send({
    type: "settle",
    ref,
    amount: 50000,
    due: me.today,
    date: me.today,
  });
  assert.equal((await read()).forecast.safe, 3900000);
  await send({
    type: "settle",
    ref,
    amount: 50000,
    due: me.today,
    date: me.today,
  });
  await send(
    { type: "settle", ref, amount: 50000, due: me.today, date: me.today },
    b,
    400,
  );
  const debt = await send({
    type: "debt",
    kind: "Piutang",
    owner: "Toni",
    wallet,
    amount: 100000,
    date: me.today,
    due: me.today,
    name: "Pinjaman",
  });
  await send({
    type: "repay",
    ref: debt,
    amount: 30000,
    date: me.today,
    wallet,
  });
  d = await read();
  assert.equal(d.wallets[0].balance, 4830000);
  assert.equal(d.debts[0].left, 70000);
  assert.equal(
    d.rows.reduce((n, r) => n + r.amount, 0),
    -100000,
  );
  const target = (await api(b, "me")).id;
  await api(b, path + "/member", { target: me.id, role: "remove" }, 403);
  await api(a, path + "/member", { target, role: "reader" });
  await send({ type: "budget", category: "Lainnya", amount: 50000 }, b, 403);
  await read();
  await api(a, path + "/member", { target, role: "remove" });
  await api(b, path, null, 403);
});
