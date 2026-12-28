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
test("Private space, invitation, retries, transfers, savings and liabilities", async () => {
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
  await send({ type: "category", name: "Pengajian", flow: "out" });
  await send({ type: "category", name: " pengajian ", flow: "out" }, b, 400);
  assert.deepEqual((await read()).categories, [
    { name: "Pengajian", flow: "out" },
  ]);
  assert.deepEqual((await api(a, "space/" + me.spaces[0].id)).categories, []);
  await send(
    {
      type: "wallet",
      kind: "Bank",
      opening: 0,
      name: "Test",
      logo: "https://example.org/img.png",
    },
    a,
    400,
  );
  const wallet = await send({
    logo: "bca",
    type: "wallet",
    kind: "Bank",
    name: "BCA",
    opening: 200000,
  });
  assert.equal((await read()).wallets[0].logo, "bca");
  const to = await send(
    { type: "wallet", kind: "E-money", name: "DANA", opening: 0 },
    b,
  );
  const c = {
      type: "transfer",
      wallet,
      to,
      amount: 100000,
      fee: 1000,
      date: me.today,
    },
    key = uuid();
  await Promise.all([send(c, a, 201, key), send(c, a, 201, key)]);
  assert.deepEqual(
    (await read()).wallets.map((w) => w.balance),
    [99000, 100000],
  );
  const plan = await send({
    type: "goal",
    wallet: to,
    target: 50000,
    name: "Sekolah",
  });
  await send({ type: "deposit", plan, amount: 50000 }, b);
  await send(
    {
      type: "entry",
      wallet: to,
      name: "Test",
      category: "Uji",
      date: me.today,
      amount: 51000,
      flow: "out",
    },
    b,
    400,
  );
  await send({ type: "spend", plan, amount: 10000 });
  await send({ type: "withdraw", plan, amount: 40000 });
  const trust = {
    type: "trust",
    owner: "Bu Sari",
    target: 150000,
    daily: 50000,
    name: "Seragam",
    due: me.today,
  };
  const p = await send(trust);
  await send({ type: "deposit", plan: p, amount: 50000 });
  await send({ type: "pay", plan: p, amount: 30000, recipient: "Toko" });
  await send({ type: "return", plan: p, amount: 20000 });
  const later = await send({ ...trust, due: "2099-12-31" });
  await send({ type: "deposit", plan: later, amount: 50000 });
  await send({ type: "return", plan: later, amount: 50000 }, b, 400);
  const temp = await send({
    type: "wallet",
    kind: "Bank",
    name: "BNI",
    opening: 0,
  });
  await send({
    type: "edit",
    wallet: temp,
    kind: "E-money",
    name: "Flazz",
    opening: 0,
  });
  assert.equal((await read()).wallets.at(-1).name, "Flazz");
  await send({ type: "delete", wallet: temp });
  assert.equal((await read()).wallets.length, 2);
  await send({ type: "delete", wallet: to }, b, 403);
  await send({ type: "delete", wallet: to }, a, 400);
  const state = await read();
  assert.equal(
    state.rows.reduce((n, r) => n + r.amount, 0),
    -11000,
  );
  assert.equal(state.wallets[1].balance, 90000);
  assert.equal(state.wallets[1].reserved, 0);
  assert.equal(state.plans[1].held, 0);
  assert.equal(state.plans[2].held, 50000);
  const payment = {
    type: "send",
    wallet,
    recipient: "Rani",
    amount: 10000,
    fee: 1000,
    date: me.today,
  };
  await send({ ...payment, recipient: "  " }, a, 400);
  await send(payment);
  const after = await read();
  assert.equal(after.wallets[0].balance, state.wallets[0].balance - 11000);
  assert.equal(after.wallets[1].balance, state.wallets[1].balance);
  assert.equal(
    after.rows.find((r) => r.name === "Kirim ke Rani")?.amount,
    -10000,
  );
  assert.equal(
    after.rows.find((r) => r.name === "Biaya kirim ke Rani")?.amount,
    -1000,
  );
  await api(a, "auth/logout", {});
  await api(a, "me", null, 401);
  await api(b, "auth/logout", {});
});
