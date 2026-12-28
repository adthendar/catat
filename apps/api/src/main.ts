import "reflect-metadata";
import { forecast } from "./forecast";
import {
  Body,
  Controller,
  Get,
  Post,
  Module,
  Headers,
  Param,
  Res,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  HttpException,
} from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { PrismaClient, Prisma } from "@prisma/client";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Server } from "socket.io";
import { z } from "zod";
import { apply, empty, command } from "./ledger";

const db = new PrismaClient();
const attempts = new Map<string, { count: number; end: number }>();
function throttle(key: string, limit = 10) {
  const now = Date.now();
  if (attempts.size >= 5000) {
    for (const [k, v] of attempts) if (v.end <= now) attempts.delete(k);
    if (attempts.size >= 5000 && !attempts.has(key))
      throw new HttpException("Coba lagi nanti", 429);
  }
  const old = attempts.get(key);
  const slot = old && old.end > now ? old : { count: 0, end: now + 60000 };
  attempts.set(key, slot);
  if (++slot.count > limit)
    throw new HttpException("Coba lagi dalam satu menit", 429);
}
const challenges = new Map<
  string,
  { digest: string; expires: number; remaining: number; user: string }
>();
async function issueCode(email: string, purpose: "reset" | "verify") {
  const token = process.env.MAIL_TOKEN,
    from = process.env.MAIL_FROM;
  if (!token || !from)
    throw new BadRequestException("Email belum diaktifkan pada server ini");
  throttle("email:" + email, 2);
  const user = await db.user.findUnique({ where: { email } });
  if (!user) return;
  const key = purpose + ":" + email,
    code = randomBytes(8).toString("hex");
  for (const [k, v] of challenges)
    if (v.expires <= Date.now()) challenges.delete(k);
  challenges.set(key, {
    digest: digest(code),
    expires: Date.now() + 600000,
    remaining: 5,
    user: user.id,
  });
  const title =
    purpose === "reset"
      ? "Pulihkan kata sandi Catet"
      : "Verifikasi email Catet";
  void fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: title,
      text:
        title +
        "\n\nKode sekali pakai kamu " +
        code +
        "\nBerlaku 10 menit. Jangan bagikan kode ini. Abaikan pesan ini jika kamu tidak memintanya.",
    }),
  })
    .then((r) => {
      if (!r.ok) console.warn("Pengiriman email Catet gagal", r.status);
    })
    .catch(() => console.warn("Layanan email tidak terhubung"));
}
function consumeCode(email: string, purpose: "reset" | "verify", code: string) {
  const key = purpose + ":" + email,
    v = challenges.get(key);
  if (
    !v ||
    v.expires <= Date.now() ||
    v.remaining-- <= 0 ||
    !timingSafeEqual(
      Buffer.from(v.digest, "hex"),
      Buffer.from(digest(code), "hex"),
    )
  )
    throw new BadRequestException("Kode salah atau kedaluwarsa");
  challenges.delete(key);
  return v.user;
}
const snapshots = new Map<string, Awaited<ReturnType<typeof replay>>>();
async function snapshot(
  tx: Prisma.TransactionClient,
  id: string,
  version: number,
) {
  const previous = snapshots.get(id);
  if (previous?.version === version) return previous;
  const state = await replay(tx, id);
  if (snapshots.size >= 32) snapshots.delete(snapshots.keys().next().value!);
  snapshots.set(id, state);
  return state;
}
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const derive = promisify(scrypt);
const credentials = z.object({
  email: z.email().max(180).toLowerCase(),
  password: z.string().min(8).max(100),
  name: z.string().trim().min(1).max(32).optional(),
});
const zoneDay = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
let io: Server;
function parse<T>(schema: z.ZodType<T>, v: unknown) {
  const r = schema.safeParse(v);
  if (!r.success)
    throw new BadRequestException(
      "Periksa isian " + r.error.issues[0].path.join("."),
    );
  return r.data;
}
async function session(headers: Record<string, string>) {
  const raw =
    headers.authorization?.replace(/^Bearer /, "") ||
    headers.cookie?.match(/(?:^|; *)catet=([a-f0-9]+)/)?.[1];
  if (!raw) throw new UnauthorizedException();
  const s = await db.session.findUnique({
    where: { token: digest(raw) },
    include: { user: true },
  });
  if (!s || s.expires < new Date()) throw new UnauthorizedException();
  return s;
}
const member = (userId: string, spaceId: string) => ({
  userId_spaceId: { userId, spaceId },
});
async function access(h: Record<string, string>, id: string) {
  const { user } = await session(h);
  if (!(await db.member.findUnique({ where: member(user.id, id) })))
    throw new ForbiddenException();
  return user;
}
type Payload = { c: z.infer<typeof command>; today: string; userId: string };
async function replay(
  tx: Prisma.TransactionClient,
  spaceId: string,
  extra?: { requestId: string; actor: string; payload: Payload },
) {
  const events = await tx.entry.findMany({
    where: { spaceId },
    orderBy: { seq: "asc" },
  });
  const state = empty();
  const history = new Map<
    string,
    { payload: Payload; actor: string; version: string; voided: boolean }
  >();
  const revisions: {
    ref: string;
    by: string;
    date: string;
    original: Payload["c"];
    voided: boolean;
  }[] = [];
  for (const e of extra ? [...events, extra] : events) {
    const payload = e.payload as Payload,
      c = payload.c;
    if (c.type !== "revise") {
      history.set(e.requestId, {
        payload,
        actor: e.actor,
        version: e.requestId,
        voided: false,
      });
      continue;
    }
    const old = history.get(c.ref);
    if (!old || old.voided || old.version !== c.version)
      throw Error("Catatan berubah, muat ulang");
    const original = old.payload.c;
    if (
      ![
        "entry",
        "transfer",
        "send",
        "deposit",
        "withdraw",
        "spend",
        "pay",
        "return",
        "settle",
        "repay",
        "adjust",
      ].includes(original.type)
    )
      throw Error("Catatan tidak dapat dikoreksi");
    if (c.changes) {
      if (
        !["entry", "transfer", "send"].includes(original.type) ||
        c.changes.date > payload.today
      )
        throw Error("Periksa jenis atau tanggal koreksi");
      old.payload = {
        ...old.payload,
        c: command.parse({ ...original, ...c.changes }),
      };
    } else old.voided = true;
    revisions.push({
      ref: c.ref,
      by: e.actor,
      date: payload.today,
      original,
      voided: old.voided,
    });
    old.version = e.requestId;
  }
  const actions: Record<string, { version: string; c: Payload["c"] }> = {};
  for (const [key, e] of history) {
    if (e.voided) continue;
    const { c, today, userId } = e.payload;
    const n = state.rows.length;
    apply(state, c, key, e.actor, today, userId);
    if (state.rows.length > n) actions[key] = { version: e.version, c };
  }
  state.rows.reverse();
  return { ...state, actions, revisions, version: events.length };
}
@Controller()
class Api {
  @Get("health") async health() {
    await db.space.findFirst({ select: { id: true } });
    return { ok: true };
  }
  @Post("auth/:mode") async auth(
    @Param("mode") mode: string,
    @Body() body: unknown,
    @Headers() h: Record<string, string>,
    @Res({ passthrough: true }) res: any,
  ) {
    if (mode === "logout") {
      const s = await session(h);
      await db.session.deleteMany({ where: { token: s.token } });
      io.in(s.token).disconnectSockets();
      res.clearCookie("catet", { path: "/" });
      return { ok: true };
    }
    const data = parse(credentials, body);
    const { email, password, name } = data;
    throttle("sign:" + email);
    let u = await db.user.findUnique({ where: { email } });
    if (mode === "register") {
      if (!name || u)
        throw new ConflictException("Isi nama atau gunakan email lain");
      const salt = randomBytes(16).toString("hex");
      const hash = (await derive(password, salt, 64)) as Buffer;
      u = await db.user.create({
        data: {
          email,
          name,
          password: salt + ":" + hash.toString("hex"),
          members: {
            create: { space: { create: { name: "Pribadi", family: false } } },
          },
        },
      });
    } else {
      const [salt, hash] = u?.password.split(":") || ["missing", ""];
      const actual = (await derive(password, salt, 64)) as Buffer;
      if (
        mode !== "login" ||
        !u ||
        !timingSafeEqual(actual, Buffer.from(hash, "hex"))
      )
        throw new UnauthorizedException("Email atau kata sandi salah");
    }
    const token = randomBytes(32).toString("hex");
    await db.session.create({
      data: {
        userId: u.id,
        token: digest(token),
        expires: new Date(Date.now() + 30 * 86400000),
      },
    });
    if (h["x-client"] === "mobile") return { token };
    res.cookie("catet", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.SECURE_COOKIE === "true",
      maxAge: 30 * 86400000,
      path: "/",
    });
    return { ok: true };
  }
  @Post("sessions/revoke") async revoke(@Headers() h: Record<string, string>) {
    const s = await session(h);
    const where = { userId: s.userId, token: { not: s.token } };
    const others = await db.session.findMany({ where });
    await db.session.deleteMany({ where });
    for (const other of others) io.in(other.token).disconnectSockets();
    return { ok: true };
  }
  @Post("account/recover") async recover(@Body() body: unknown) {
    const { email } = parse(
      z.object({ email: z.email().toLowerCase().max(180) }),
      body,
    );
    await issueCode(email, "reset");
    return { ok: true };
  }
  @Post("account/reset") async reset(@Body() body: unknown) {
    const { email, code, password } = parse(
      z.object({
        email: z.email().toLowerCase().max(180),
        code: z.string().trim().max(32),
        password: z.string().min(8).max(100),
      }),
      body,
    );
    const id = consumeCode(email, "reset", code);
    const salt = randomBytes(16).toString("hex"),
      hash = (await derive(password, salt, 64)) as Buffer;
    const sessions = await db.session.findMany({ where: { userId: id } });
    await db.$transaction([
      db.user.update({
        where: { id, email },
        data: { password: salt + ":" + hash.toString("hex"), verified: true },
      }),
      db.session.deleteMany({ where: { userId: id } }),
    ]);
    for (const s of sessions) io.in(s.token).disconnectSockets();
    return { ok: true };
  }
  @Post("account/verify") async verify(
    @Headers() h: Record<string, string>,
    @Body() body: unknown,
  ) {
    const { user } = await session(h);
    const { code } = parse(
      z.object({ code: z.string().trim().max(32).optional() }),
      body,
    );
    if (!code) await issueCode(user.email, "verify");
    else {
      if (consumeCode(user.email, "verify", code) !== user.id)
        throw new ForbiddenException();
      await db.user.update({
        where: { id: user.id },
        data: { verified: true },
      });
    }
    return { ok: true };
  }
  @Post("account/close") async close(
    @Headers() h: Record<string, string>,
    @Body() body: unknown,
  ) {
    const { user } = await session(h);
    const { password, confirm } = parse(
      z.object({ password: z.string().max(100), confirm: z.literal("HAPUS") }),
      body,
    );
    throttle("password:" + user.id);
    const [salt, hash] = user.password.split(":");
    if (
      !timingSafeEqual(
        (await derive(password, salt, 64)) as Buffer,
        Buffer.from(hash, "hex"),
      )
    )
      throw new ForbiddenException("Kata sandi tidak sesuai");
    const removed = await db.$transaction(async (tx) => {
      const spaces = await tx.space.findMany({
        where: { members: { some: { userId: user.id } } },
        include: { members: true },
      });
      if (
        spaces.some(
          (s) =>
            s.family &&
            s.members.length > 1 &&
            s.members.some((m) => m.userId === user.id && m.role === "owner"),
        )
      )
        throw new BadRequestException("Kelola akses anggota keluarga dahulu");
      const ids = spaces.filter((s) => s.members.length === 1).map((s) => s.id);
      await tx.member.deleteMany({ where: { userId: user.id } });
      await tx.entry.deleteMany({ where: { spaceId: { in: ids } } });
      await tx.space.deleteMany({ where: { id: { in: ids } } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.user.delete({ where: { id: user.id } });
      return ids;
    });
    removed.forEach((id) => snapshots.delete(id));
    io.in("user:" + user.id).disconnectSockets();
    challenges.delete("reset:" + user.email);
    challenges.delete("verify:" + user.email);
    return { ok: true };
  }
  @Post("account/password") async changePassword(
    @Headers() h: Record<string, string>,
    @Body() body: unknown,
  ) {
    const s = await session(h);
    const { current, next } = parse(
      z.object({
        current: z.string().max(100),
        next: z.string().min(8).max(100),
      }),
      body,
    );
    throttle("password:" + s.userId);
    const [salt, hash] = s.user.password.split(":");
    const actual = (await derive(current, salt, 64)) as Buffer;
    if (!timingSafeEqual(actual, Buffer.from(hash, "hex")))
      throw new ForbiddenException("Kata sandi saat ini tidak sesuai");
    const fresh = randomBytes(16).toString("hex"),
      nextHash = (await derive(next, fresh, 64)) as Buffer;
    await db.user.update({
      where: { id: s.userId, password: s.user.password },
      data: { password: fresh + ":" + nextHash.toString("hex") },
    });
    challenges.delete("reset:" + s.user.email);
    return this.revoke(h);
  }
  @Get("me") async me(@Headers() h: Record<string, string>) {
    const { user } = await session(h);
    const spaces = await db.space.findMany({
      where: { members: { some: { userId: user.id } } },
      select: {
        id: true,
        name: true,
        family: true,
        members: {
          select: { role: true, user: { select: { name: true, id: true } } },
        },
      },
      orderBy: { family: "asc" },
    });
    return {
      name: user.name,
      id: user.id,
      verified: user.verified,
      mail: !!(process.env.MAIL_TOKEN && process.env.MAIL_FROM),
      spaces,
      today: zoneDay(),
    };
  }
  @Post("family") async family(
    @Headers() h: Record<string, string>,
    @Body() body: unknown,
  ) {
    const { userId } = await session(h);
    const { code, name } = parse(
      z.object({
        code: z.string().trim().min(12).optional(),
        name: z.string().trim().min(1).max(30).optional(),
      }),
      body,
    );
    if (code) {
      throttle("invite:" + userId);
      const space = await db.space.findUnique({
        where: { invite: digest(code) },
      });
      if (
        !space ||
        (await db.member.findUnique({ where: member(userId, space.id) }))
      )
        throw new BadRequestException("Kode tidak berlaku");
      await db.$transaction(async (tx) => {
        const claimed = await tx.space.updateMany({
          where: {
            id: space.id,
            invite: digest(code),
            expires: { gt: new Date() },
          },
          data: { invite: null, expires: null },
        });
        if (!claimed.count)
          throw new BadRequestException("Kode sudah kedaluwarsa");
        await tx.member.create({
          data: { userId, spaceId: space.id, role: "editor" },
        });
      });
      io.to(space.id).emit("changed", space.id);
      return { id: space.id };
    }
    if (!name) throw new BadRequestException("Isi nama keluarga");
    return db.space.create({
      data: {
        name,
        family: true,
        members: { create: { userId, role: "owner" } },
      },
      select: { id: true },
    });
  }
  @Post("space/:id/member") async manage(
    @Headers() h: Record<string, string>,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const u = await access(h, id);
    const { target, role } = parse(
      z.object({
        target: z.string().min(1),
        role: z.enum(["editor", "reader", "remove"]),
      }),
      body,
    );
    const owner = await db.member.findUnique({ where: member(u.id, id) });
    if (owner?.role !== "owner" || target === u.id)
      throw new ForbiddenException();
    await db.$transaction(async (tx) => {
      await tx.space.update({
        where: { id },
        data: { invite: null, expires: null },
      });
      if (role === "remove")
        await tx.member.deleteMany({ where: { spaceId: id, userId: target } });
      else
        await tx.member.updateMany({
          where: { spaceId: id, userId: target },
          data: { role },
        });
    });
    io.to(id).emit("changed", id);
    if (role === "remove") io.in("user:" + target).socketsLeave(id);
    return { ok: true };
  }
  @Post("space/:id/invite") async invite(
    @Headers() h: Record<string, string>,
    @Param("id") id: string,
  ) {
    const actor = await access(h, id);
    const m = await db.member.findUnique({ where: member(actor.id, id) });
    if (m?.role !== "owner" && m?.role !== "legacy")
      throw new ForbiddenException();
    const code = randomBytes(12).toString("hex");
    const r = await db.space.updateMany({
      where: { id, family: true },
      data: { invite: digest(code), expires: new Date(Date.now() + 900000) },
    });
    if (!r.count) throw new ForbiddenException();
    return { code };
  }
  @Get("space/:id") async read(
    @Headers() h: Record<string, string>,
    @Param("id") id: string,
  ) {
    await access(h, id);
    const space = await db.space.findUniqueOrThrow({
      where: { id },
      select: { version: true },
    });
    const today = zoneDay();
    if (h["x-catet-version"] === space.version + "@" + today)
      return { unchanged: true };
    const data = await snapshot(db, id, space.version);
    return { ...data, forecast: forecast(data, today) };
  }
  @Post("space/:id") async write(
    @Headers() h: Record<string, string>,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const user = await access(h, id);
    const { requestId, c } = parse(
      z.object({ requestId: z.uuid(), c: command }),
      body,
    );
    const today = zoneDay();
    await db.$transaction(
      async (tx) => {
        // Serialize writers for this space only, including offline retries.
        const [space] = await tx.$queryRaw<
          { version: number }[]
        >`SELECT version FROM Space WHERE id=${id} FOR UPDATE`;
        const m = await tx.member.findUnique({ where: member(user.id, id) });
        if (!m || m.role === "reader")
          throw new ForbiddenException("Tidak memiliki izin mencatat");
        if (
          m.role === "editor" &&
          ["delete", "restore", "settings", "budget", "stop"].includes(c.type)
        )
          throw new ForbiddenException("Hanya pemilik keluarga");
        if (c.type === "revise" && m.role === "editor") {
          const entry = await tx.entry.findUnique({
            where: { spaceId_requestId: { spaceId: id, requestId: c.ref } },
          });
          if ((entry?.payload as Payload | undefined)?.userId !== user.id)
            throw new ForbiddenException();
        }
        const prior = await tx.entry.findUnique({
          where: { spaceId_requestId: { spaceId: id, requestId } },
        });
        if (prior) {
          const old = prior.payload as { c: unknown; userId: string };
          if (
            old.userId !== user.id ||
            JSON.stringify(command.parse(old.c)) !== JSON.stringify(c)
          )
            throw new ConflictException("Kode permintaan sudah dipakai");
          return;
        }
        try {
          if (c.type === "schedule" && c.due < today)
            throw Error("Pilih jadwal mulai hari ini");
          if ("date" in c && c.date && c.date > today)
            throw Error("Tanggal belum tiba");
          if (c.type === "revise")
            await replay(tx, id, {
              requestId,
              actor: user.name,
              payload: { c, today, userId: user.id },
            });
          else
            apply(
              structuredClone(await snapshot(tx, id, space.version)),
              c,
              requestId,
              user.name,
              today,
              user.id,
            );
        } catch (e) {
          throw new BadRequestException(
            e instanceof z.ZodError
              ? "Periksa kembali perubahan"
              : (e as Error).message,
          );
        }
        await tx.entry.create({
          data: {
            spaceId: id,
            requestId,
            seq: space.version + 1,
            actor: user.name,
            payload: { c, today, userId: user.id },
          },
        });
        await tx.space.update({
          where: { id },
          data: { version: { increment: 1 } },
        });
      },
      { timeout: 15000 },
    );
    io.to(id).emit("changed", id);
    return { ok: true };
  }
}
@Module({ controllers: [Api] })
class App {}
async function start() {
  const app = await NestFactory.create(App);
  app.use((req: any, res: any, next: () => void) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    if (req.method === "POST" && !req.is("application/json"))
      return res.status(415).end();
    next();
  });
  io = new Server(app.getHttpServer(), { transports: ["websocket"] });
  io.use(async (socket, next) => {
    try {
      const s = await session(
        socket.handshake.headers as Record<string, string>,
      );
      socket.data.user = s.userId;
      socket.data.expires = s.expires.getTime();
      socket.join(s.token);
      socket.join("user:" + s.userId);
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });
  io.on("connection", (socket) => {
    // Session lifetime exceeds Node's maximum setTimeout delay.
    const expire = () => {
      const left = socket.data.expires - Date.now();
      if (left <= 0) {
        socket.disconnect(true);
        return;
      }
      timer = setTimeout(expire, Math.min(left, 86400000));
    };
    let timer: ReturnType<typeof setTimeout>;
    socket.once("disconnect", () => clearTimeout(timer));
    expire();
    socket.on("watch", async (id) => {
      if (typeof id !== "string" || id.length > 191) return;
      try {
        if (
          await db.member.findUnique({ where: member(socket.data.user, id) })
        ) {
          if (socket.connected && Date.now() < socket.data.expires)
            socket.join(id);
        }
      } catch {
        socket.disconnect(true);
      }
    });
  });
  await app.listen(3001, "0.0.0.0");
}
start();
