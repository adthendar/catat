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

test("Split, QRIS, correction conflicts, undo and password rotation", async () => {
  const email = uuid() + "@example.test",
    password = uuid(),
    next = uuid();
  const { token } = await api("", "auth/register", {
    email,
    password,
    name: "Rani",
  });
  const second = await api("", "auth/login", { email, password });
  const me = await api(token, "me"),
    path = "space/" + me.spaces[0].id;
  const write = async (c, status = 201) => {
    const requestId = uuid();
    await api(token, path, { requestId, c }, status);
    return requestId;
  };
  const wallet = await write({
    type: "wallet",
    kind: "Bank",
    opening: 500000,
    name: "BCA",
  });
  const c = {
    type: "entry",
    date: me.today,
    amount: 120000,
    category: "Makan",
    name: "Swalayan",
    flow: "out",
    wallet,
    method: "QRIS",
    split: { category: "Belanja", amount: 40000 },
  };
  const ref = await write(c);
  let d = await api(token, path);
  assert.deepEqual(
    d.rows.map((r) => r.amount),
    [-40000, -80000],
  );
  assert.equal(d.wallets[0].balance, 380000);
  assert.ok(d.rows.every((r) => r.method === "QRIS"));
  assert.equal(d.forecast.flow.at(-1).expense, 120000);
  const revise = { type: "revise", ref, version: ref };
  await write({ ...revise, changes: { amount: 10000, date: me.today } }, 400);
  await write(revise);
  d = await api(token, path);
  assert.equal(d.wallets[0].balance, 500000);
  assert.equal(d.rows.length, 0);
  await write(revise, 400);
  const check = await fetch("http://127.0.0.1:54801/" + path, {
    headers: {
      authorization: "Bearer " + token,
      "x-catet-version": d.version + "@" + me.today,
    },
  });
  assert.deepEqual(await check.json(), { unchanged: true });
  await api(token, "account/password", { current: password, next });
  await api(second.token, "me", null, 401);
  await api("", "auth/login", { email, password }, 401);
  const login = await api("", "auth/login", { email, password: next });
  assert.equal((await api(login.token, "me")).id, me.id);
  await api(token, "account/close", { confirm: "BATAL", password: next }, 400);
  await api(token, "auth/logout", {});
  await api(login.token, "auth/logout", {});
});
