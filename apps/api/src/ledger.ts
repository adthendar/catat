import { z } from "zod";

const label = z.string().trim().min(1).max(70);
const amount = z.number().int().positive().max(999999999999);
const date = z.iso.date();
const id = z.uuid();
const walletFields = {
  logo: z
    .string()
    .max(48000)
    .regex(
      /^(?:[a-z0-9-]{1,48}|data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+={0,2})$/,
    )
    .nullable()
    .optional(),
  name: label,
  kind: z.enum(["Bank", "E-money", "Tunai"]),
  opening: amount.or(z.literal(0)),
};
export const command = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("send"),
    category: label.optional(),
    wallet: id,
    recipient: label,
    amount,
    fee: amount.or(z.literal(0)),
    date,
  }),
  z.object({
    type: z.literal("revise"),
    ref: id,
    version: id,
    changes: z
      .object({
        date,
        amount,
        name: label.optional(),
        category: label.optional(),
        wallet: id.optional(),
        fee: amount.or(z.literal(0)).optional(),
        recipient: label.optional(),
      })
      .optional(),
  }),
  z.object({
    type: z.literal("settings"),
    payday: z.number().int().min(1).max(31),
    floor: amount.or(z.literal(0)),
  }),
  z.object({
    type: z.literal("budget"),
    category: label,
    amount: amount.or(z.literal(0)),
    interval: z.enum(["day", "week", "month"]).default("month"),
    roll: z.boolean().default(false),
  }),
  z.object({
    type: z.literal("schedule"),
    wallet: id,
    name: label,
    due: date,
    amount,
    category: label,
    flow: z.enum(["out", "in"]),
    repeat: z.enum(["once", "week", "month", "year", "day"]),
  }),
  z.object({ type: z.literal("settle"), ref: id, due: date, amount, date }),
  z.object({ type: z.literal("stop"), ref: id }),
  z.object({
    type: z.literal("debt"),
    kind: z.enum(["Utang", "Piutang", "Talangan", "Patungan"]),
    name: label,
    owner: label,
    wallet: id,
    amount,
    date,
    due: date,
  }),
  z.object({ type: z.literal("repay"), ref: id, wallet: id, amount, date }),
  z.object({
    type: z.literal("adjust"),
    wallet: id,
    actual: amount.or(z.literal(0)),
    expected: amount.or(z.literal(0)),
    date,
  }),
  z.object({ type: z.literal("restore"), wallet: id }),
  z.object({
    type: z.literal("category"),
    flow: z.enum(["in", "out"]),
    name: label,
  }),
  z.object({ type: z.literal("wallet"), ...walletFields }),
  z.object({ type: z.literal("edit"), wallet: id, ...walletFields }),
  z.object({ type: z.literal("delete"), wallet: id }),
  z.object({
    type: z.literal("entry"),
    method: label.optional(),
    split: z.object({ amount, category: label }).optional(),
    wallet: id,
    flow: z.enum(["in", "out"]),
    amount,
    date,
    category: label,
    name: label,
  }),
  z.object({
    type: z.literal("transfer"),
    wallet: id,
    to: id,
    amount,
    fee: amount.or(z.literal(0)),
    date,
  }),
  z.object({
    type: z.literal("goal"),
    deadline: date.optional(),
    name: label,
    target: amount,
    wallet: id,
  }),
  z.object({
    type: z.literal("trust"),
    storage: id.optional(),
    name: label,
    target: amount,
    owner: label,
    due: date,
    daily: amount,
  }),
  z.object({
    type: z.enum(["deposit", "spend", "withdraw", "pay", "return"]),
    plan: id,
    date: date.optional(),
    amount,
    recipient: label.optional(),
  }),
]);
type Cmd = z.infer<typeof command>;
type Wallet = {
  logo?: string | null;
  id: string;
  name: string;
  kind: string;
  opening: number;
  balance: number;
  reserved: number;
  linked: boolean;
  archived: boolean;
};
type Plan = {
  id: string;
  name: string;
  target: number;
  wallet?: string;
  owner?: string;
  due?: string;
  daily?: number;
  storage?: string;
  deadline?: string;
  held: number;
  used: number;
};
type Row = {
  id: string;
  date: string;
  method?: string;
  actorId?: string;
  by: string;
  name: string;
  category: string;
  amount: number;
  wallet?: string;
  to?: string;
  plan?: string;
  delta?: number;
};
export function empty() {
  return {
    settings: { payday: 1, floor: 0 },
    budgets: [] as (Extract<Cmd, { type: "budget" }> & { start: string })[],
    schedules: [] as (Extract<Cmd, { type: "schedule" }> & {
      id: string;
      paid: number;
      anchor: string;
      closed: boolean;
    })[],
    debts: [] as (Extract<Cmd, { type: "debt" }> & {
      id: string;
      left: number;
    })[],
    categories: [] as { name: string; flow: "in" | "out" }[],
    wallets: [] as Wallet[],
    plans: [] as Plan[],
    rows: [] as Row[],
  };
}
export type Ledger = ReturnType<typeof empty>;
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
// Replay in committed sequence. Historical dates affect reports, never the commit order.
export function apply(
  s: Ledger,
  c: Cmd,
  key: string,
  by: string,
  today: string,
  actorId?: string,
) {
  const wallet = (id: string) => {
    const w = s.wallets.find((x) => x.id === id && !x.archived);
    check(w, "Dompet tidak ditemukan");
    return w;
  };
  const change = (w: Wallet, n: number) => {
    check(
      Number.isSafeInteger(w.balance + n) && w.balance + n >= w.reserved,
      "Saldo bebas tidak cukup",
    );
    w.balance += n;
    w.linked = true;
  };
  const row = (data: Omit<Row, "id" | "by" | "date">) =>
    s.rows.push({
      id: key,
      by,
      actorId,
      date: ("date" in c && c.date) || today,
      ...data,
    });
  if (c.type === "revise") throw Error("Perlu menghitung ulang riwayat");
  if (c.type === "settings") s.settings = { payday: c.payday, floor: c.floor };
  else if (c.type === "budget") {
    const prev = s.budgets.find((b) => b.category === c.category);
    s.budgets = s.budgets.filter((b) => b.category !== c.category);
    if (c.amount) s.budgets.push({ ...c, start: prev?.start ?? today });
  } else if (c.type === "adjust") {
    const w = wallet(c.wallet);
    check(w.balance === c.expected, "Saldo berubah, cek ulang");
    const delta = c.actual - w.balance;
    check(delta !== 0, "Saldo sudah cocok");
    change(w, delta);
    row({
      name: "Koreksi saldo",
      category: "Penyesuaian",
      wallet: w.id,
      amount: 0,
      delta,
    });
  } else if (c.type === "schedule") {
    wallet(c.wallet).linked = true;
    s.schedules.push({ ...c, id: key, anchor: c.due, paid: 0, closed: false });
  } else if (c.type === "settle" || c.type === "stop") {
    const a = s.schedules.find((a) => a.id === c.ref);
    check(a && !a.closed, "Jadwal tidak aktif");
    if (c.type === "stop") a.closed = true;
    else {
      check(a.due === c.due, "Jadwal sudah diperbarui");
      check(c.amount <= a.amount - a.paid, "Nominal melebihi sisa");
      const n = c.amount * (a.flow === "in" ? 1 : -1);
      change(wallet(a.wallet), n);
      row({
        name: a.name,
        category: a.category,
        wallet: a.wallet,
        amount: n,
        plan: a.id,
      });
      a.paid += c.amount;
      if (a.paid === a.amount) {
        if (a.repeat === "once") a.closed = true;
        else {
          const d = new Date(a.due);
          if (a.repeat === "week" || a.repeat === "day")
            d.setUTCDate(d.getUTCDate() + (a.repeat === "week" ? 7 : 1));
          else {
            d.setUTCMonth(
              d.getUTCMonth() + (a.repeat === "year" ? 12 : 1) + 1,
              0,
            );
            d.setUTCDate(Math.min(d.getUTCDate(), Number(a.anchor.slice(-2))));
          }
          a.due = d.toISOString().slice(0, 10);
          a.paid = 0;
        }
      }
    }
  } else if (c.type === "debt" || c.type === "repay") {
    const debt =
      c.type === "debt"
        ? { ...c, id: key, left: c.amount }
        : s.debts.find((d) => d.id === c.ref);
    check(debt && c.amount <= debt.left, "Periksa sisa utang");
    const delta =
      c.amount *
      (debt.kind === "Utang" ? 1 : -1) *
      (c.type === "debt" ? 1 : -1);
    change(wallet(c.wallet), delta);
    if (c.type === "debt") s.debts.push(debt);
    else debt.left -= c.amount;
    row({
      name:
        (c.type === "repay" ? "Pelunasan " : "") +
        debt.owner +
        " · " +
        debt.name,
      category: debt.kind,
      wallet: c.wallet,
      amount: 0,
      delta,
      plan: debt.id,
    });
  } else if (c.type === "category") {
    const name = c.name.replace(/\s+/g, " ");
    check(
      !s.categories.some(
        (x) => x.flow === c.flow && x.name.toLowerCase() === name.toLowerCase(),
      ),
      "Kategori sudah ada",
    );
    s.categories.push({ name, flow: c.flow });
  } else if (c.type === "wallet" || c.type === "edit") {
    check(
      !s.wallets.some(
        (w) =>
          !w.archived &&
          w.name.toLowerCase() === c.name.toLowerCase() &&
          (c.type === "wallet" || w.id !== c.wallet),
      ),
      "Nama dompet sudah dipakai",
    );
    const fields = {
      name: c.name,
      kind: c.kind,
      opening: c.opening,
      ...(c.logo !== undefined ? { logo: c.logo } : {}),
    };
    if (c.type === "wallet")
      s.wallets.push({
        ...fields,
        id: key,
        reserved: 0,
        balance: c.opening,
        linked: false,
        archived: false,
      });
    else {
      const w = wallet(c.wallet);
      check(!w.linked || c.opening === w.opening, "Saldo awal sudah terkunci");
      Object.assign(w, fields, { balance: w.balance + c.opening - w.opening });
    }
  } else if (c.type === "restore") {
    const archived = s.wallets.find((w) => w.id === c.wallet && w.archived);
    check(archived, "Dompet tidak ada di arsip");
    check(
      !s.wallets.some(
        (w) =>
          !w.archived && w.name.toLowerCase() === archived.name.toLowerCase(),
      ),
      "Ganti nama dompet aktif yang sama dahulu",
    );
    archived.archived = false;
  } else if (c.type === "delete") {
    const w = wallet(c.wallet);
    check(
      w.balance === 0 &&
        !s.schedules.some((a) => a.wallet === w.id && !a.closed) &&
        !s.plans.some(
          (p) => (p.wallet === w.id || p.storage === w.id) && p.used < p.target,
        ),
      "Kosongkan saldo dan selesaikan tujuan dahulu",
    );
    if (w.linked) w.archived = true;
    else s.wallets.splice(s.wallets.indexOf(w), 1);
  } else if (c.type === "entry") {
    const n = c.flow === "in" ? c.amount : -c.amount;
    change(wallet(c.wallet), n);
    const split = c.split;
    if (split)
      check(
        split.amount < c.amount &&
          split.category.toLowerCase() !== c.category.toLowerCase(),
        "Periksa nominal dan kategori kedua",
      );
    const secondary = split ? (c.flow === "in" ? 1 : -1) * split.amount : 0;
    row({
      name: c.name,
      category: c.category,
      amount: n - secondary,
      wallet: c.wallet,
      method: c.method,
    });
    if (split)
      s.rows.push({
        id: key + "-split",
        by,
        actorId,
        date: c.date,
        name: c.name,
        category: split.category,
        amount: secondary,
        wallet: c.wallet,
        method: c.method,
      });
  } else if (c.type === "send") {
    change(wallet(c.wallet), -c.amount - c.fee);
    row({
      wallet: c.wallet,
      name: "Kirim ke " + c.recipient,
      category: c.category ?? "Kirim uang",
      amount: -c.amount,
    });
    if (c.fee)
      s.rows.push({
        id: key + "-fee",
        by,
        actorId,
        date: c.date,
        wallet: c.wallet,
        name: "Biaya kirim ke " + c.recipient,
        category: "Biaya admin",
        amount: -c.fee,
      });
  } else if (c.type === "transfer") {
    check(c.wallet !== c.to, "Pilih dua dompet berbeda");
    const src = wallet(c.wallet),
      dst = wallet(c.to);
    change(src, -c.amount - c.fee);
    change(dst, c.amount);
    row({
      wallet: c.wallet,
      to: c.to,
      name: src.name + " → " + dst.name,
      category: "Transfer",
      amount: -c.fee,
      delta: c.amount,
    });
  } else if (c.type === "goal" || c.type === "trust") {
    if (c.type === "goal") wallet(c.wallet).linked = true;
    else {
      if (c.storage) wallet(c.storage).linked = true;
      check(c.daily <= c.target, "Cicilan melebihi target");
    }
    s.plans.push({ ...c, id: key, held: 0, used: 0 });
  } else {
    const p = s.plans.find((x) => x.id === c.plan);
    check(p, "Tujuan tidak ditemukan");
    const deposit = c.type === "deposit",
      n = c.amount;
    check(
      deposit ? n <= p.target - p.used - p.held : n <= p.held,
      "Nominal melebihi batas",
    );
    let name: string;
    if (p.wallet) {
      const w = wallet(p.wallet);
      check(
        deposit || c.type === "spend" || c.type === "withdraw",
        "Aksi tabungan tidak valid",
      );
      check(!deposit || w.balance - w.reserved >= n, "Saldo bebas tidak cukup");
      w.reserved += deposit ? n : -n;
      if (c.type === "spend") change(w, -n);
      name = deposit ? "Sisihkan" : c.type === "spend" ? "Pakai" : "Tarik";
    } else {
      check(
        deposit || c.type === "pay" || c.type === "return",
        "Aksi titipan tidak valid",
      );
      check(
        deposit || (today >= p.due! && (c.date ?? today) >= p.due!),
        "Belum jatuh tempo",
      );
      if (p.storage) {
        const w = wallet(p.storage);
        const delta = deposit ? n : -n;
        w.reserved += delta;
        change(w, delta);
      }
      check(c.type !== "pay" || c.recipient, "Isi penerima pembayaran");
      name = deposit
        ? "Terima dari " + p.owner
        : c.type === "pay"
          ? "Bayar ke " + c.recipient
          : "Serahkan ke " + p.owner;
    }
    p.held += deposit ? n : -n;
    if (!deposit && c.type !== "withdraw") p.used += n;
    row({
      plan: p.id,
      wallet: p.wallet ?? p.storage,
      name: name + " · " + p.name,
      category: p.wallet ? "Tabungan" : "Titip Bayar",
      amount: c.type === "spend" ? -n : 0,
      delta: deposit ? n : -n,
    });
  }
  return s;
}
