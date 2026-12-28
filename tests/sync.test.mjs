import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { io } from "socket.io-client";
test("WebSocket notifies spouse after commit", { timeout: 12000 }, async () => {
  const url = "http://127.0.0.1:54801";
  async function send(path, body, token) {
    const r = await fetch(url + "/" + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-client": "mobile",
        authorization: "Bearer " + token,
      },
      body: JSON.stringify(body),
    });
    assert.equal(r.status, 201);
    return r.json();
  }
  async function register(name) {
    return (
      await send("auth/register", {
        name,
        email: randomUUID() + "@example.test",
        password: randomUUID(),
      })
    ).token;
  }
  const a = await register("Ayah"),
    b = await register("Ibu");
  const { id } = await send("family", { name: "Rumah" }, a);
  const { code } = await send("space/" + id + "/invite", {}, a);
  await send("family", { code }, b);
  const s = io(url, {
    transports: ["websocket"],
    extraHeaders: { Cookie: "catet=" + b },
    reconnection: false,
  });
  try {
    await new Promise((resolve, reject) => {
      s.once("connect", resolve);
      s.once("connect_error", reject);
    });
    s.emit("watch", id);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const notification = new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(Error("no notification")), 3500);
      s.once("changed", (v) => {
        clearTimeout(t);
        resolve(v);
      });
    });
    await send(
      "space/" + id,
      {
        requestId: randomUUID(),
        c: { type: "wallet", opening: 15000, name: "Tunai", kind: "Tunai" },
      },
      a,
    );
    assert.equal(await notification, id);
  } finally {
    s.close();
    await send("auth/logout", {}, a);
    await send("auth/logout", {}, b);
  }
});
