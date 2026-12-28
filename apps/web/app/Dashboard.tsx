"use client";
import { Send, Flame, Eye, EyeOff, Check, ArrowRight } from "lucide-react";
import { SegmentedControl } from "@mantine/core";

import Insight from "./Insight";
import "./insight.css";
import {
  Field,
  Rupiah,
  DateField,
  Credentials,
  Flow,
  Category,
  Credits,
  DeleteWallet,
  WalletFields,
  WalletIcon,
  WalletPicker,
} from "./Fields";
import { useState, useMemo, useEffect, useRef, FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { io } from "socket.io-client";
import {
  House,
  CalendarDays,
  Plus,
  Wallet,
  ChartColumn,
  Users,
  Coins,
  HandCoins,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Settings2,
  GraduationCap,
  HeartPulse,
  Zap,
  Smartphone,
  Wifi,
  Tv,
  Laptop,
  Plane,
} from "lucide-react";
import { Planner, Toolbox, tools, type Planning } from "./Planner";
import { Checkbox, TextInput, Select } from "@mantine/core";
import { Trends, Activity } from "./FinancePanels";
import { Archive, ChevronDown } from "lucide-react";
import { Appearance } from "./Appearance";
import { Companion, Journey } from "./Companion";
import Ciko from "./Ciko";
type WalletT = {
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
  storage?: string;
  deadline?: string;
  daily?: number;
  held: number;
  used: number;
};
function PlanIcon({ plan }: { plan: Plan }) {
  const choices = [
    [/sekolah|kuliah|buku|seragam|\bspp\b/i, GraduationCap],
    [/bpjs|kesehatan|obat|rumah sakit/i, HeartPulse],
    [/pln|listrik/i, Zap],
    [/paket data|pulsa|\bhp\b|handphone|ponsel/i, Smartphone],
    [/internet|wifi|indihome/i, Wifi],
    [/netflix|film|streaming|\btv\b/i, Tv],
    [/laptop|komputer/i, Laptop],
    [/liburan|mudik|wisata/i, Plane],
    [/rumah|kos|kontrakan/i, House],
  ] as const;
  const Icon =
    choices.find(([pattern]) => pattern.test(plan.name))?.[1] ??
    (plan.owner ? HandCoins : Coins);
  return <Icon aria-hidden="true" />;
}
export type Row = {
  method?: string;
  actorId?: string;
  id: string;
  name: string;
  date: string;
  amount: number;
  category: string;
  by: string;
  delta?: number;
  to?: string;
  wallet?: string;
  plan?: string;
};
export type Data = Planning & {
  categories: { name: string; flow: string }[];
  wallets: WalletT[];
  plans: Plan[];
  rows: Row[];
};
type Space = {
  id: string;
  name: string;
  family: boolean;
  members: { role: string; user: { id: string; name: string } }[];
};
type Account = {
  mail?: boolean;
  verified?: boolean;
  id: string;
  name: string;
  today: string;
  spaces: Space[];
};
const rp = (n: number) =>
  (n < 0 ? "−" : "") + "Rp" + Math.abs(n).toLocaleString("id-ID");
const date = (d: string) => new Date(d + "T12:00:00");
const key = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
function shift(d: string, n: number, month = false) {
  const t = date(d);
  if (month) t.setMonth(t.getMonth() + n, 1);
  else t.setDate(t.getDate() + n);
  return key(t);
}
const fmt = (s: string, opt: Intl.DateTimeFormatOptions) =>
  date(s).toLocaleDateString("id-ID", opt);
const empty: Data = {
  categories: [],
  wallets: [],
  plans: [],
  rows: [],
  actions: {},
  schedules: [],
  debts: [],
  revisions: [],
  settings: { payday: 1, floor: 0 },
  forecast: undefined,
};
async function api(path: string, body?: unknown, version?: string) {
  const res = await fetch("/api/" + path, {
    cache: "no-store",
    headers: version ? { "x-catet-version": version } : {},
    ...(body
      ? {
          method: "POST",
          body: JSON.stringify(body),
          headers: { "Content-Type": "application/json" },
        }
      : {}),
  });
  if (res.status === 401 && path === "me") return null;
  if (!res.ok) throw Error((await res.json()).message || "Gagal menyimpan");
  return res.json();
}
const menu = ["Beranda", "Kalender", "Catet", "Dompet", "Insight"];
const symbols = [House, CalendarDays, Plus, Wallet, ChartColumn];
const labels: Record<string, string> = {
  entry: "Catet baru",
  transfer: "Transfer",
  wallet: "Tambah dompet",
  edit: "Edit dompet",
  goal: "Tujuan baru",
  trust: "Titipan baru",
  deposit: "Setor",
  withdraw: "Tarik ke saldo bebas",
  spend: "Pakai tabungan",
  pay: "Bayarkan",
  return: "Serahkan ke penitip",
};
const palette = ["#ffba31", "#ff8874", "#afb8fa", "#64dfd2", "#c4eb72"];
export default function Page() {
  const [user, setUser] = useState<Account | null>(),
    [sid, setSid] = useState(""),
    [data, setData] = useState<Data>(empty);
  const [cheer, celebrate] = useState(0);
  const [page, setPage] = useState("Beranda"),
    [op, setOp] = useState(""),
    [id, setId] = useState(""),
    [day, setDay] = useState(""),
    [code, setCode] = useState("");
  const [external, setExternal] = useState(false),
    [mask, hide] = useState(false);
  const [recover, setRecover] = useState<null | string>(null);
  const [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [flow, setFlow] = useState("out"),
    [fire, setFire] = useState(0);
  const [split, splitMode] = useState(false);
  const [focus, setFocus] = useState(""),
    [deadline, setDeadline] = useState(false);
  const article = useRef<HTMLElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    reduce = useReducedMotion();
  const refreshActive = useRef<() => Promise<void>>(async () => {});
  const retry = useRef({ body: "", requestId: "" });
  const space = user?.spaces.find((s) => s.id === sid);
  function note(s: string) {
    clearTimeout(timer.current);
    setMsg(s);
    timer.current = setTimeout(() => setMsg(""), 3400);
  }
  function go(p: string) {
    if (page === "Insight" && p !== "Insight" && user) setDay(user.today);
    setFocus("");
    setPage(p);
    setOp("");
    setCode("");
    article.current?.scrollTo(0, 0);
  }
  function open(type: string, k = "") {
    setMsg("");
    splitMode(false);
    setDeadline(false);
    if (page !== "Kalender" && user) setDay(user.today);
    setId(k);
    setOp(type);
    setFlow("out");
    setExternal(data.wallets.filter((w) => !w.archived).length < 2);
    article.current?.scrollTo(0, 0);
  }
  async function start(preferred?: string) {
    const u: Account | null = await api("me");
    setUser(u);
    if (u) {
      setDay(u.today);
      choose(u.spaces.find((s) => s.id === preferred)?.id || u.spaces[0].id);
    }
  }
  function choose(s: string) {
    if (s !== sid) {
      setData(empty);
      setCode("");
      if (user) setDay(user.today);
      celebrate(0);
    }
    setSid(s);
    go("Beranda");
  }
  useEffect(() => {
    setRegister(location.search.includes("daftar=1"));
    start().catch(() => {
      setUser(null);
      note("Server belum terhubung");
    });
  }, []);
  useEffect(() => {
    if (!sid) return;
    let live = true,
      seq = 0;
    let currentVersion = "";
    async function refresh() {
      const current = ++seq;
      try {
        const d = await api("space/" + sid, undefined, currentVersion);
        if (live && seq === current && !d.unchanged) {
          currentVersion = d.version + "@" + d.forecast?.today;
          setData(d);
          if (d.forecast?.today)
            setUser((u) =>
              u && u.today !== d.forecast.today
                ? { ...u, today: d.forecast.today }
                : u,
            );
        }
      } catch {
        if (live && seq === current) {
          currentVersion = "";
          setData(empty);
          note("Tidak bisa memuat dompet. Coba masuk lagi.");
        }
      }
    }
    refresh();
    refreshActive.current = refresh;
    const socket = io(location.protocol + "//" + location.hostname + ":54801", {
      transports: ["websocket"],
    });
    socket.on("connect", () => {
      socket.emit("watch", sid);
      refresh();
    });
    socket.on("changed", () => {
      refresh();
      api("me")
        .then((u) => {
          if (live && u) setUser(u);
        })
        .catch(() => {});
    });
    const sync = setInterval(refresh, 30000);
    return () => {
      live = false;
      socket.disconnect();
      clearInterval(sync);
    };
  }, [sid]);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setMsg("");
    try {
      await fn();
    } catch (e) {
      note((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function commit(c: Record<string, unknown>) {
    const body = JSON.stringify([sid, c]);
    if (retry.current.body !== body)
      retry.current = { body, requestId: crypto.randomUUID() };
    await api("space/" + sid, { requestId: retry.current.requestId, c });
    retry.current = { body: "", requestId: "" };
    setOp("");
    if (c.type === "entry") {
      setDay(String(c.date));
      go("Beranda");
    }
    celebrate((n) => n + 1);
    note("✓ Berhasil dicatat");
    if (
      !reduce &&
      ["entry", "deposit", "spend", "settle", "repay", "send"].includes(
        String(c.type),
      )
    )
      setFire(Date.now());
    await refreshActive.current();
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (e.currentTarget.querySelector('[aria-busy="true"]')) return;
    const f: Record<string, any> = Object.fromEntries(
      new FormData(e.currentTarget),
    );
    run(async () => {
      if (!user) {
        await api("auth/" + (register ? "register" : "login"), f);
        await start();
        return;
      }
      if (!op) {
        const r = await api("family", f);
        await start(r.id);
        return;
      }
      for (const k of ["amount", "target", "daily", "opening", "fee"])
        if (k in f) f[k] = Number(String(f[k]).replaceAll(".", ""));
      if (f.storage === "outside") delete f.storage;
      if (!f.category && op === "transfer") delete f.category;
      if (["deposit", "withdraw", "spend", "pay", "return"].includes(op))
        f.date = user.today;
      if (f.splitAmount) {
        f.split = {
          amount: Number(String(f.splitAmount).replaceAll(".", "")),
          category: f.second,
        };
        delete f.second;
        delete f.splitAmount;
      }
      if (!f.method) delete f.method;
      if (f.logo === "") f.logo = null;
      if (op === "edit") f.wallet = id;
      if (["deposit", "withdraw", "spend", "pay", "return"].includes(op))
        f.plan = id;
      await commit({ ...f, type: op === "transfer" && external ? "send" : op });
    });
  }
  const save = (name: string) => (
    <button className="cta" disabled={busy}>
      {busy ? "Menyimpan…" : name}
    </button>
  );
  const text = (k: string, s: string) => <Field label={s} name={k} />;
  const num = (k: string, s: string, v?: number, min = 1, lock = false) => (
    <Rupiah label={s} name={k} value={v} min={min} lock={lock} />
  );
  const notice = <output className={msg ? "on" : ""}>{msg}</output>;
  const recorded = useMemo(
    () => new Set(data.rows.map((r) => r.date)),
    [data.rows],
  );
  if (!user || !day)
    return (
      <main className="login">
        <article className="auth">
          <Appearance />
          <Ciko />
          <h1 className="logo">Catet!</h1>
          <p className="note">Satu tempat buat duit sendiri dan keluarga.</p>
          {user !== undefined && (
            <>
              {recover !== null ? (
                <>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const body = Object.fromEntries(
                        new FormData(e.currentTarget),
                      );
                      run(async () => {
                        if (!recover) {
                          await api("account/recover", body);
                          setRecover(String(body.email));
                          note("Cek email bila akun sudah terdaftar");
                        } else {
                          await api("account/reset", {
                            ...body,
                            email: recover,
                          });
                          setRecover(null);
                          note("Kata sandi baru tersimpan");
                        }
                      });
                    }}
                  >
                    {recover ? (
                      <>
                        <p>{recover}</p>
                        <TextInput
                          required
                          label="Kode email"
                          name="code"
                          autoComplete="one-time-code"
                        />
                        <TextInput
                          type="password"
                          required
                          minLength={8}
                          maxLength={100}
                          label="Kata sandi baru"
                          name="password"
                          autoComplete="new-password"
                        />
                      </>
                    ) : (
                      <TextInput
                        type="email"
                        name="email"
                        required
                        label="Email akun"
                      />
                    )}
                    {save(recover ? "Pulihkan akun" : "Kirim kode")}
                  </form>
                  <button className="link" onClick={() => setRecover(null)}>
                    Kembali
                  </button>
                </>
              ) : (
                <>
                  <form onSubmit={submit}>
                    {register && text("name", "Nama panggilan")}
                    <Credentials register={register} />
                    {save(register ? "Buat akun" : "Masuk")}
                  </form>
                  <button
                    className="link"
                    onClick={() => setRegister(!register)}
                  >
                    {register
                      ? "Sudah punya akun? Masuk"
                      : "Belum punya akun? Daftar"}
                  </button>
                  {!register && (
                    <button className="link" onClick={() => setRecover("")}>
                      Lupa kata sandi?
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </article>
        {notice}
      </main>
    );
  const { today } = user;

  let streak = 0;
  while (recorded.has(shift(today, -streak))) streak++;
  const display = (n: number) => (mask ? "••••••" : rp(n));
  const planStatus = (g: Plan, left: number) => {
    if (g.used === g.target) return "Selesai";
    if (!g.due) return left ? "Kurang " + rp(left) : "Tercapai";
    const days = Math.round(
      (date(g.due).getTime() - date(today).getTime()) / 86400000,
    );
    return days > 0
      ? days + " hari lagi"
      : days === 0
        ? "Hari ini"
        : "Jatuh tempo";
  };
  const archive = data.wallets.filter((w) => w.archived);
  const wallets = data.wallets.filter((w) => !w.archived),
    w = wallets.find((x) => x.id === id),
    plan = data.plans.find((x) => x.id === id);
  const total = wallets.reduce((a, b) => a + b.balance, 0),
    reserved = wallets.reduce((a, b) => a + b.reserved, 0);
  const monthly = data.rows.filter((r) => r.date.startsWith(day.slice(0, 7))),
    daily = data.rows.filter((r) => r.date === day);
  const income = monthly.reduce((a, r) => a + Math.max(0, r.amount), 0),
    expense = monthly.reduce((a, r) => a - Math.min(0, r.amount), 0);
  const categories = [
    ...new Set(monthly.filter((r) => r.amount < 0).map((r) => r.category)),
  ]
    .map((name) => ({
      name,
      value: -monthly
        .filter((r) => r.category === name && r.amount < 0)
        .reduce((a, r) => a + r.amount, 0),
    }))
    .sort((a, b) => b.value - a.value);
  const picker = (name = "wallet", label = "Sumber dana") => (
    <WalletPicker name={name} label={label} wallets={wallets} />
  );
  const rows = (items: Row[], grouped = false) =>
    items.length ? (
      items.map((r) => (
        <div
          key={r.id}
          className="item inspect"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.click();
          }}
          onClick={() => {
            go(tools[1]);
            setFocus(r.id.replace(/-(fee|split)$/, ""));
          }}
        >
          <span
            className="tag"
            style={{
              background:
                r.amount < 0 ? "#ff9476" : r.amount > 0 ? "#c3ef75" : "#b9aaff",
            }}
          >
            {r.amount < 0 ? (
              <ArrowUpRight />
            ) : r.amount > 0 ? (
              <ArrowDownLeft />
            ) : (
              <Coins />
            )}
          </span>
          <div>
            <h3>{r.name}</h3>
            <small>
              {r.by} · {r.category} {r.method && "· " + r.method}
              {!grouped && (
                <>
                  {" "}
                  ·
                  {data.wallets.find((w) => w.id === r.wallet)?.name ||
                    "Titipan"}{" "}
                  · {fmt(r.date, { day: "numeric", month: "short" })}
                </>
              )}
            </small>
          </div>
          <b>
            {display(r.delta ?? r.amount)}
            {r.to && r.amount < 0 && <small>Admin {display(r.amount)}</small>}
          </b>
        </div>
      ))
    ) : (
      <p className="note">Belum ada catatan.</p>
    );
  const calendar = page === "Kalender";
  const monthTitle = fmt(day, { month: "long", year: "numeric" });
  const monthBar = (
    <div className="flex">
      <button
        aria-label="Bulan lalu"
        className="round"
        onClick={() => setDay(shift(day, -1, true))}
      >
        <ChevronLeft />
      </button>
      <h2>{monthTitle}</h2>
      <button
        aria-label="Bulan depan"
        className="round"
        onClick={() => setDay(shift(day, 1, true))}
      >
        <ChevronRight />
      </button>
    </div>
  );
  const first = day.slice(0, 8) + "01";
  const totals = new Map<string, { out: number; in: number }>();
  const spending = new Map<string, number>();
  for (const r of calendar ? monthly : []) {
    const t = totals.get(r.date) ?? { in: 0, out: 0 };
    if (r.amount < 0) {
      t.out -= r.amount;
      spending.set(r.category, (spending.get(r.category) ?? 0) - r.amount);
    } else t.in += r.amount;
    totals.set(r.date, t);
  }
  const peak = Math.max(1, ...Array.from(totals.values(), (t) => t.out));
  const top = [...spending].sort((a, b) => b[1] - a[1])[0];
  const dueItems = [
    ...data.schedules.filter((x) => !x.closed),
    ...data.debts.filter((x) => x.left > 0),
    ...data.plans.filter((x) => x.due && x.used < x.target),
  ];
  const pending = dueItems.filter((x) => x.due === day);
  const activeDays = Array.from(totals.values()).filter(
    (t) => t.out > 0,
  ).length;
  const plans = data.plans.filter(
    (g) => !!g.owner === (page === "Titip Bayar"),
  );
  if (page === "Titip Bayar") {
    plans.sort(
      (a, b) =>
        Number(a.used === a.target) - Number(b.used === b.target) ||
        a.due!.localeCompare(b.due!),
    );
  }
  const quick = (
    <div className="shortcuts">
      {["Transfer", "Tabungan", "Titip Bayar", "Keluarga"].map((s, i) => {
        const I = [Send, Coins, HandCoins, Users][i];
        return (
          <button
            key={s}
            onClick={() =>
              i === 0 ? open(wallets.length ? "transfer" : "wallet") : go(s)
            }
          >
            <span>
              <I />
            </span>
            {s}
          </button>
        );
      })}
    </div>
  );
  const hero = (
    <section className={page === "Dompet" ? "balance compact" : "balance"}>
      <div className="flex">
        <span>Saldo {space?.family ? "keluarga" : "pribadi"}</span>
        <button
          aria-label={mask ? "Lihat saldo" : "Sembunyikan saldo"}
          onClick={() => hide(!mask)}
        >
          {mask ? <EyeOff /> : <Eye />}
        </button>
      </div>
      <div className="balance-value">{display(total)}</div>
      <button className="free" onClick={() => go("Tabungan")}>
        Bebas {display(total - reserved)}
        <ChevronRight />
      </button>
      {page === "Beranda" && (
        <>
          <Ciko event={cheer} />
          <div className="balance-links">
            <button onClick={() => go("Dompet")}>
              <Wallet />
              Dompet ({wallets.length})
            </button>
            <button onClick={() => go("Insight")}>
              <ArrowRight />
              Insight
            </button>
          </div>
        </>
      )}
    </section>
  );
  const stats = (
    <div className="stats">
      <button onClick={() => go("Insight")}>
        <ArrowDownLeft />
        <div>
          Masuk · {monthTitle}
          <b>{display(income)}</b>
        </div>
      </button>
      <button onClick={() => go("Insight")}>
        <ArrowUpRight />
        <div>
          Keluar · {monthTitle}
          <b>{display(expense)}</b>
        </div>
      </button>
    </div>
  );
  const week = (
    <div className="week">
      <div className="flex">
        <strong>
          <Flame />
          {streak} hari mencatat
        </strong>
        <button onClick={() => setDay(today)}>Hari ini</button>
      </div>
      <div>
        {Array.from({ length: 7 }, (_, i) => {
          const d = shift(today, i - 6);
          return (
            <button
              key={d}
              aria-pressed={day === d}
              aria-label={fmt(d, { dateStyle: "full" })}
              onClick={() => setDay(d)}
            >
              {fmt(d, { weekday: "short" })}
              <span>{recorded.has(d) ? <Check /> : date(d).getDate()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
  function entryForm() {
    return (
      <form className="money-form" key={op + id} onSubmit={submit}>
        {op === "entry" && (
          <>
            <Flow value={flow} change={setFlow} />
            {text("name", "Catatan")}
            <Category
              key={flow}
              flow={flow}
              categories={data.categories ?? []}
              create={async (name) => {
                await api("space/" + sid, {
                  requestId: crypto.randomUUID(),
                  c: { type: "category", name, flow },
                });
                await refreshActive.current();
              }}
            />
          </>
        )}
        {op === "entry" && (
          <details>
            <summary>Metode bayar & bagi kategori</summary>
            <Select
              label="Metode"
              name="method"
              clearable
              data={[
                "QRIS",
                "Kartu debit",
                "Transfer",
                "Tunai",
                "Kartu kredit",
                "Virtual account",
              ]}
            />
            <Checkbox
              checked={split}
              onChange={(e) => splitMode(e.currentTarget.checked)}
              label="Bagi ke dua kategori"
            />
            {split && (
              <>
                <TextInput
                  name="second"
                  required
                  maxLength={70}
                  label="Kategori kedua"
                />
                {num("splitAmount", "Bagian kategori kedua")}
                <small>
                  Masukkan total transaksi di Nominal. Sisanya masuk kategori
                  pertama.
                </small>
              </>
            )}
          </details>
        )}
        {["wallet", "edit"].includes(op) && (
          <>
            <WalletFields wallet={w} />
            {num("opening", "Saldo awal", w?.opening ?? 0, 0, w?.linked)}
          </>
        )}
        {["trust", "goal"].includes(op) && (
          <>
            {text("name", op === "trust" ? "Keperluan" : "Nama tujuan")}
            {num("target", "Target")}
          </>
        )}
        {op === "goal" && (
          <>
            <Checkbox
              label="Tetapkan tanggal target"
              checked={deadline}
              onChange={(e) => setDeadline(e.currentTarget.checked)}
            />
            {deadline && (
              <DateField
                name="deadline"
                label="Tanggal target"
                min={today}
                initial={shift(today, 30)}
              />
            )}
          </>
        )}
        {op === "trust" && (
          <>
            {text("owner", "Nama penitip")}
            <Select
              required
              allowDeselect={false}
              label="Simpan titipan di"
              name="storage"
              defaultValue="outside"
              data={[
                { value: "outside", label: "Terpisah dari dompet" },
                ...wallets.map((w) => ({ value: w.id, label: w.name })),
              ]}
            />
            {num("daily", "Cicilan per hari")}
            <DateField
              label="Jatuh tempo"
              name="due"
              initial={shift(today, 30)}
              min={today}
            />
          </>
        )}
        {plan && (
          <div className="card plan">
            <h2>{plan.name}</h2>
            {plan.owner}
            <p>
              Terkumpul {rp(plan.held)} dari {rp(plan.target)}
            </p>
          </div>
        )}
        {["entry", "transfer", "goal"].includes(op) && picker()}
        {op === "transfer" && (
          <>
            <SegmentedControl
              aria-label="Tujuan transfer"
              value={external ? "send" : "own"}
              onChange={(v) => setExternal(v === "send")}
              data={[
                {
                  value: "own",
                  label: "Dompet sendiri",
                  disabled: wallets.length < 2,
                },
                { value: "send", label: "Ke orang lain" },
              ]}
            />
            {external ? (
              <>
                {text("recipient", "Nama penerima")}
                <TextInput
                  label="Kategori kiriman"
                  name="category"
                  defaultValue="Kirim uang"
                  maxLength={70}
                />
                <small>
                  Nominal dan biaya admin dicatat sebagai pengeluaran. Uang
                  tidak dikirim lewat Catet.
                </small>
              </>
            ) : (
              <>
                {picker("to", "Tujuan")}
                <small>
                  Antardompet sendiri, hanya biaya admin yang masuk pengeluaran.
                </small>
              </>
            )}
            {num("fee", "Biaya admin", 0, 0)}
          </>
        )}
        {["entry", "transfer"].includes(op) && (
          <DateField label="Tanggal" name="date" initial={day} max={today} />
        )}
        {op === "pay" && text("recipient", "Penerima pembayaran")}
        {!["wallet", "edit", "trust", "goal"].includes(op) &&
          num(
            "amount",
            "Nominal",
            plan
              ? op === "deposit"
                ? plan.daily &&
                  Math.min(plan.daily, plan.target - plan.used - plan.held)
                : plan.held
              : undefined,
          )}
        {save("Simpan")}
        {["wallet", "edit"].includes(op) && <Credits />}
      </form>
    );
  }
  return (
    <main>
      <article ref={article} inert={busy}>
        <header>
          {op ? (
            <>
              <button
                aria-label="Kembali"
                className="round"
                onClick={() => setOp("")}
              >
                <ChevronLeft />
              </button>
              <h2>{labels[op]}</h2>
            </>
          ) : (
            <>
              <h1 className={page === "Beranda" ? "logo" : ""}>
                {page === "Beranda" ? (
                  <>
                    <span className="initial">
                      {user.name[0].toUpperCase()}
                    </span>
                    Halo, {user.name}!
                  </>
                ) : (
                  page
                )}
              </h1>
              <Appearance />
              <button className="pill" onClick={() => go("Keluarga")}>
                <Settings2 />
                {space?.name}
              </button>
            </>
          )}
        </header>
        <motion.div
          key={op || page}
          initial={reduce ? false : { opacity: 0.5, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {mask && (op || (page !== "Beranda" && page !== "Dompet")) ? (
            <button className="cta" onClick={() => hide(false)}>
              Tampilkan nominal untuk melanjutkan
            </button>
          ) : op ? (
            entryForm()
          ) : (
            <>
              {tools.includes(page) && (
                <Planner
                  storageKey={"catet-fav:" + user.id + ":" + sid}
                  key={sid + page}
                  page={page}
                  today={today}
                  data={data}
                  focus={focus}
                  save={async (c) => {
                    setBusy(true);
                    try {
                      await commit(c);
                    } catch (e) {
                      note((e as Error).message);
                      throw e;
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              )}
              {["Beranda", "Dompet"].includes(page) && (
                <>
                  {page === "Beranda" ? (
                    <div className="overview">
                      <div>
                        {hero}
                        {quick}
                      </div>
                      <div>
                        <Toolbox go={go} mask={mask} data={data} />
                        {stats}
                      </div>
                    </div>
                  ) : (
                    hero
                  )}
                  {page === "Beranda" && !mask && !data.rows.length && (
                    <Journey data={data} act={open} go={go} />
                  )}
                  {page === "Beranda" && !mask && (
                    <Companion
                      key={sid}
                      family={space?.family}
                      go={go}
                      today={today}
                      data={data}
                    />
                  )}
                  {page === "Beranda" && week}
                  {!wallets.length && (
                    <button className="cta" onClick={() => open("wallet")}>
                      + Tambah dompet pertama
                    </button>
                  )}
                </>
              )}
              {(page === "Beranda" || calendar) && (
                <>
                  {calendar && (
                    <>
                      {monthBar}
                      <div className="heatKey">
                        <span>Keluar</span>
                        <b />
                        <b />
                        <b />
                        <b />
                        <i />
                        Masuk
                        <i className="due" />
                        Jatuh tempo
                      </div>
                      <div className="monthgrid heat">
                        {"Sen Sel Rab Kam Jum Sab Min".split(" ").map((x) => (
                          <b key={x}>{x}</b>
                        ))}
                        {Array.from(
                          { length: (date(first).getDay() + 6) % 7 },
                          (_, i) => (
                            <span key={i} />
                          ),
                        )}
                        {Array.from(
                          {
                            length: date(
                              shift(shift(first, 1, true), -1),
                            ).getDate(),
                          },
                          (_, i) => {
                            const d = shift(first, i),
                              t = totals.get(d),
                              out = t?.out ?? 0,
                              income = t?.in ?? 0,
                              due = dueItems.some((x) => x.due === d);
                            return (
                              <button
                                key={d}
                                aria-pressed={d === day}
                                aria-current={d === today ? "date" : undefined}
                                aria-label={[
                                  fmt(d, { day: "numeric", month: "long" }),
                                  "Keluar " + rp(out),
                                  "Masuk " + rp(income),
                                  due ? "Jatuh tempo" : "",
                                ].join(" ")}
                                className="heatDay"
                                data-level={
                                  out
                                    ? Math.ceil((4 * out) / peak)
                                    : income
                                      ? "in"
                                      : 0
                                }
                                style={{
                                  background: out
                                    ? [
                                        "#fff0e3",
                                        "#ffd3aa",
                                        "#ffa979",
                                        "#ff835d",
                                      ][Math.ceil((4 * out) / peak) - 1]
                                    : income
                                      ? "#d6f7cb"
                                      : "#f6f5fa",
                                }}
                                onClick={() => setDay(d)}
                              >
                                {i + 1}
                                <small>
                                  {out || income
                                    ? (out ? "−" : "+") +
                                      Intl.NumberFormat("id-ID", {
                                        notation: "compact",
                                        maximumFractionDigits: 1,
                                      }).format(out || income)
                                    : " "}
                                </small>
                                <span>
                                  {income > 0 && <i />}
                                  {due && <i className="due" />}
                                </span>
                              </button>
                            );
                          },
                        )}
                      </div>
                      {monthly.length > 0 && (
                        <details className="recap">
                          <summary>Rekap {monthTitle}</summary>
                          <strong>
                            {totals.size} hari tercatat · {activeDays} hari
                            belanja
                          </strong>
                          {top && (
                            <p>
                              Pengeluaran terbesar di {top[0]} sebesar{" "}
                              {rp(top[1])}.
                            </p>
                          )}
                          <button
                            className="link"
                            onClick={() => go("Insight")}
                          >
                            Lihat Insight <ChevronRight />
                          </button>
                        </details>
                      )}
                      {pending.map((x) => (
                        <button
                          className="deadline"
                          key={x.id}
                          onClick={() =>
                            go(
                              "closed" in x
                                ? "Tagihan"
                                : "left" in x
                                  ? "Utang & piutang"
                                  : "Titip Bayar",
                            )
                          }
                        >
                          {x.name} · Jatuh tempo <ChevronRight />
                        </button>
                      ))}
                    </>
                  )}
                  <div className="flex">
                    <h2>
                      {day === today
                        ? "Hari ini"
                        : fmt(day, { day: "numeric", month: "long" })}
                    </h2>
                    {calendar ? (
                      <button className="link" onClick={() => setDay(today)}>
                        Ke hari ini
                      </button>
                    ) : (
                      <button className="link" onClick={() => go("Kalender")}>
                        Kalender <ChevronRight />
                      </button>
                    )}
                  </div>
                  {rows(daily)}
                </>
              )}
              {page === "Dompet" && (
                <>
                  <div className="deck">
                    {wallets.map((w, i) => (
                      <details key={w.id} className={"stacked shade" + (i % 6)}>
                        <summary className="wallet-title">
                          <WalletIcon wallet={w} />
                          <span>
                            <strong>{w.name}</strong>
                            <small>{w.kind}</small>
                          </span>
                          <span>
                            <b>{display(w.balance)}</b>
                            <small>
                              Bebas {display(w.balance - w.reserved)}
                            </small>
                          </span>
                        </summary>
                        <div className="inside-stack">
                          <div className="reserveLine">
                            Disisihkan<b>{display(w.reserved)}</b>
                          </div>
                          <div className="flex">
                            <button
                              className="pill"
                              onClick={() => open("edit", w.id)}
                            >
                              Edit
                            </button>
                            <DeleteWallet
                              name={w.name}
                              linked={w.linked}
                              remove={() =>
                                run(() =>
                                  commit({ type: "delete", wallet: w.id }),
                                )
                              }
                            />
                          </div>
                          <Activity
                            items={data.rows.filter(
                              (r) => r.wallet === w.id || r.to === w.id,
                            )}
                            render={(items) => rows(items, true)}
                            wallet={w.id}
                            masked={mask}
                          />
                        </div>
                      </details>
                    ))}
                  </div>
                  <details className="archive">
                    <summary>
                      <Archive />
                      <span>Arsip dompet ({archive.length})</span>
                      <ChevronDown />
                    </summary>
                    {!archive.length && (
                      <p className="note">Belum ada dompet di arsip.</p>
                    )}
                    {archive.map((w) => (
                      <section key={w.id} className="card plan">
                        <div className="wallet-title">
                          <WalletIcon wallet={w} />
                          <div>
                            <h2>{w.name}</h2>
                            <small>
                              {w.kind} · {display(w.balance)}
                            </small>
                          </div>
                        </div>
                        <Activity
                          items={data.rows.filter(
                            (r) => r.wallet === w.id || r.to === w.id,
                          )}
                          render={(items) => rows(items, true)}
                          wallet={w.id}
                          masked={mask}
                        />
                        <button
                          className="pill"
                          disabled={busy}
                          onClick={() =>
                            run(() => commit({ type: "restore", wallet: w.id }))
                          }
                        >
                          Pulihkan
                        </button>
                      </section>
                    ))}
                  </details>
                  {!!wallets.length && (
                    <button className="cta" onClick={() => open("wallet")}>
                      Tambah dompet
                    </button>
                  )}
                  {wallets.length > 0 && (
                    <button
                      className="cta secondary"
                      onClick={() => open("transfer")}
                    >
                      Transfer / top up
                    </button>
                  )}
                </>
              )}
              {page === "Insight" && (
                <>
                  {monthBar}
                  <Insight
                    key={sid + day.slice(0, 7)}
                    categories={categories}
                    income={income}
                    expense={expense}
                    previous={data.rows
                      .filter(
                        (r) =>
                          r.date.startsWith(shift(day, -1, true).slice(0, 7)) &&
                          (day.slice(0, 7) !== today.slice(0, 7) ||
                            r.date.slice(-2) <= today.slice(-2)) &&
                          r.amount < 0,
                      )
                      .reduce((sum, r) => sum - r.amount, 0)}
                    previousName={
                      fmt(shift(day, -1, true), { month: "long" }) +
                      (day.slice(0, 7) === today.slice(0, 7)
                        ? " · periode setara"
                        : "")
                    }
                  />
                  {data.forecast?.flow && <Trends data={data} />}
                </>
              )}
              {page === "Keluarga" && (
                <>
                  <div className="card family">
                    <b>Masuk sebagai {user.name}</b>
                    {user.spaces.map((s) => (
                      <button
                        key={s.id}
                        className="item"
                        onClick={() => choose(s.id)}
                      >
                        {s.name} {sid === s.id ? "✓" : ""}
                        <ChevronRight />
                      </button>
                    ))}
                  </div>
                  {space?.family && (
                    <>
                      <h2>
                        {space.name} · {monthTitle}
                      </h2>
                      {data.forecast && (
                        <section className="shared">
                          <span>Uang bebas keluarga</span>
                          <strong>{rp(data.forecast.free)}</strong>
                          <small>
                            Hanya data ruang ini. Dompet pribadi tetap terpisah.
                          </small>
                          <div>
                            <button onClick={() => go("Tabungan")}>
                              Tabungan bersama
                              <b>
                                {rp(
                                  data.plans
                                    .filter((p) => !p.owner)
                                    .reduce((v, p) => v + p.held, 0),
                                )}
                              </b>
                            </button>
                            <button onClick={() => go("Tagihan")}>
                              Tagihan hingga gajian
                              <b>{rp(data.forecast.bills)}</b>
                            </button>
                            <button onClick={() => go("Anggaran")}>
                              Anggaran aktif
                              <b>{data.forecast.budgets.length}</b>
                            </button>
                            <button onClick={() => go("Rencana uang")}>
                              Aman hari ini<b>{rp(data.forecast.daily)}</b>
                            </button>
                          </div>
                        </section>
                      )}
                      <Companion
                        key={sid}
                        family
                        go={go}
                        today={today}
                        data={data}
                      />
                      <p>{space.members.map((m) => m.user.name).join(" & ")}</p>
                      {space.members.find((m) => m.user.id === user.id)
                        ?.role === "owner" &&
                        space.members
                          .filter((m) => m.user.id !== user.id)
                          .map((m) => (
                            <Select
                              key={m.user.id}
                              label={m.user.name}
                              value={m.role}
                              data={[
                                { value: "editor", label: "Bisa mencatat" },
                                { value: "reader", label: "Hanya lihat" },
                                { value: "remove", label: "Cabut akses" },
                              ]}
                              onChange={(role) => {
                                if (
                                  role &&
                                  confirm("Ubah akses " + m.user.name + "?")
                                )
                                  run(async () => {
                                    await api("space/" + sid + "/member", {
                                      target: m.user.id,
                                      role,
                                    });
                                    setUser(await api("me"));
                                    setCode("");
                                  });
                              }}
                            />
                          ))}
                      {[...new Set(monthly.map((r) => r.actorId ?? r.by))].map(
                        (actor) => {
                          const a = monthly.filter(
                              (r) => (r.actorId ?? r.by) === actor,
                            ),
                            name = a[0].by;
                          return (
                            <details key={actor} className="card plan">
                              <summary>
                                {name} · {a.length} catatan
                              </summary>
                              Masuk{" "}
                              {rp(
                                a.reduce(
                                  (n, r) => n + Math.max(0, r.amount),
                                  0,
                                ),
                              )}{" "}
                              · Keluar{" "}
                              {rp(
                                a.reduce(
                                  (n, r) => n + Math.min(0, r.amount),
                                  0,
                                ),
                              )}
                              {rows(a)}
                            </details>
                          );
                        },
                      )}
                      <button
                        className="cta"
                        onClick={() =>
                          run(async () =>
                            setCode(
                              (await api("space/" + sid + "/invite", {})).code,
                            ),
                          )
                        }
                      >
                        Undang pasangan
                      </button>
                      {code && (
                        <p>
                          Kode sekali pakai selama 15 menit
                          <br />
                          <strong>{code}</strong>
                        </p>
                      )}
                    </>
                  )}
                  <form onSubmit={submit}>
                    {text("name", "Nama keluarga baru")}
                    {save("Buat keluarga")}
                  </form>
                  <form onSubmit={submit}>
                    {text("code", "Kode dari pasangan")}
                    {save("Gabung keluarga")}
                  </form>
                  <details className="card">
                    <summary>Email dan keamanan</summary>
                    {user.verified ? (
                      <p>Email terverifikasi</p>
                    ) : user.mail ? (
                      <>
                        <button
                          className="pill"
                          onClick={() =>
                            run(async () => {
                              await api("account/verify", {});
                              note("Periksa kotak masuk email");
                            })
                          }
                        >
                          Kirim kode verifikasi
                        </button>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const body = Object.fromEntries(
                              new FormData(e.currentTarget),
                            );
                            run(async () => {
                              await api("account/verify", body);
                              setUser(await api("me"));
                              note("Email terverifikasi");
                            });
                          }}
                        >
                          <TextInput
                            required
                            label="Kode email"
                            name="code"
                            autoComplete="one-time-code"
                          />
                          {save("Verifikasi")}
                        </form>
                      </>
                    ) : (
                      <p>Layanan email belum diaktifkan oleh pengelola.</p>
                    )}
                    <h3>Ganti kata sandi</h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        const body = Object.fromEntries(new FormData(form));
                        run(async () => {
                          await api("account/password", body);
                          form.reset();
                          note(
                            "Kata sandi berubah, perangkat lain sudah keluar",
                          );
                        });
                      }}
                    >
                      <TextInput
                        type="password"
                        label="Kata sandi saat ini"
                        name="current"
                        autoComplete="current-password"
                        required
                      />
                      <TextInput
                        type="password"
                        label="Kata sandi baru"
                        name="next"
                        minLength={8}
                        maxLength={100}
                        autoComplete="new-password"
                        required
                      />
                      {save("Ubah kata sandi")}
                    </form>
                  </details>
                  <button
                    className="link"
                    onClick={() =>
                      run(async () => {
                        await api("auth/logout", {});
                        location.reload();
                      })
                    }
                  >
                    Keluar akun
                  </button>
                  <button
                    className="pill"
                    onClick={() =>
                      run(async () => {
                        await api("sessions/revoke", {});
                        note("Perangkat lain sudah keluar");
                      })
                    }
                  >
                    Keluar di perangkat lain
                  </button>
                  <details className="card">
                    <summary>Tutup akun</summary>
                    <p>
                      Ekspor data dahulu. Akun dan ruang tanpa anggota lain akan
                      dihapus permanen. Catatan bersama tetap terlihat oleh
                      anggota lain. Salinan lama dapat tersimpan dalam backup
                      pengelola.
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const body = Object.fromEntries(
                          new FormData(e.currentTarget),
                        );
                        if (
                          body.confirm === "HAPUS" &&
                          confirm(
                            "Hapus akun dan data pribadi secara permanen?",
                          )
                        )
                          run(async () => {
                            await api("account/close", body);
                            location.replace("/app");
                          });
                      }}
                    >
                      <TextInput
                        required
                        name="password"
                        label="Kata sandi akun"
                        type="password"
                        autoComplete="current-password"
                      />
                      <TextInput
                        required
                        name="confirm"
                        pattern="HAPUS"
                        label="Ketik HAPUS"
                      />
                      {save("Hapus akun permanen")}
                    </form>
                  </details>
                </>
              )}
              {["Tabungan", "Titip Bayar"].includes(page) && (
                <>
                  <section className="card">
                    <b>
                      {page === "Tabungan"
                        ? "Dana dialokasikan"
                        : "Milik penitip · di luar saldo"}
                    </b>
                    <div className="big">
                      {rp(plans.reduce((n, p) => n + p.held, 0))}
                    </div>
                  </section>
                  <button
                    className="cta"
                    onClick={() =>
                      open(
                        page === "Titip Bayar"
                          ? "trust"
                          : wallets.length
                            ? "goal"
                            : "wallet",
                      )
                    }
                  >
                    {page === "Titip Bayar"
                      ? "Tambah penitip"
                      : wallets.length
                        ? "Buat tujuan"
                        : "Tambah dompet dahulu"}
                  </button>
                  <div className="deck">
                    {plans.map((g, i) => {
                      const left = g.target - g.held - g.used,
                        ready = !g.due || g.due <= today;
                      return (
                        <details
                          key={g.id}
                          className={
                            g.used === g.target
                              ? "stacked completed"
                              : "stacked shade" + (i % 6)
                          }
                        >
                          <summary>
                            <span className="plan-badge">
                              <PlanIcon plan={g} />
                            </span>
                            <span>
                              <strong>{g.name}</strong>
                              <small>
                                {g.owner ||
                                  wallets.find((x) => x.id === g.wallet)?.name}
                              </small>
                            </span>
                            <span>
                              <b>{display(g.held)}</b>
                              <small>{planStatus(g, left)}</small>
                            </span>
                          </summary>
                          <div className="inside-stack">
                            {g.owner && (
                              <button
                                className="pill"
                                onClick={async () => {
                                  const report = [
                                    g.name + " · " + g.owner,
                                    "Terkumpul " + rp(g.held),
                                    "Sudah diserahkan " + rp(g.used),
                                    "Sisa setoran " + rp(left),
                                    ...data.rows
                                      .filter((r) => r.plan === g.id)
                                      .map(
                                        (r) =>
                                          r.date +
                                          " · " +
                                          r.name +
                                          " · " +
                                          rp(r.delta ?? r.amount),
                                      ),
                                  ].join("\n");
                                  try {
                                    if (navigator.share)
                                      await navigator.share({ text: report });
                                    else {
                                      await navigator.clipboard.writeText(
                                        report,
                                      );
                                      note("Rekap disalin");
                                    }
                                  } catch {
                                    note("Berbagi dibatalkan");
                                  }
                                }}
                              >
                                Bagikan rekap
                              </button>
                            )}
                            {g.storage && (
                              <p>
                                Disimpan di{" "}
                                {
                                  data.wallets.find((w) => w.id === g.storage)
                                    ?.name
                                }
                              </p>
                            )}
                            {g.deadline && (
                              <p>
                                Target{" "}
                                {fmt(g.deadline, { dateStyle: "medium" })} ·{" "}
                                {rp(
                                  Math.ceil(
                                    left /
                                      Math.max(
                                        1,
                                        Math.ceil(
                                          (Date.parse(g.deadline) -
                                            Date.parse(today)) /
                                            86400000,
                                        ),
                                      ),
                                  ),
                                )}
                                /hari
                              </p>
                            )}
                            {g.due && (
                              <p>
                                {rp(g.daily!)}/hari ·{" "}
                                {fmt(g.due, { dateStyle: "medium" })}
                              </p>
                            )}
                            <small>
                              Target {rp(g.target)} · Sisa {rp(left)}
                            </small>
                            <div className="progress">
                              <motion.div
                                initial={reduce ? false : { width: 0 }}
                                animate={{
                                  width: (1 - left / g.target) * 100 + "%",
                                }}
                              />
                            </div>
                            <p>
                              {g.used ? "Sudah digunakan " + rp(g.used) : ""}
                            </p>
                            <div className="flex">
                              {left > 0 && (
                                <button
                                  className="pill"
                                  onClick={() => open("deposit", g.id)}
                                >
                                  {g.owner ? "Cicil" : "Sisihkan"}
                                </button>
                              )}
                              {ready && g.held > 0 && (
                                <>
                                  <button
                                    className="pill"
                                    onClick={() =>
                                      open(g.owner ? "pay" : "spend", g.id)
                                    }
                                  >
                                    {g.owner ? "Bayar" : "Pakai"}
                                  </button>
                                  <button
                                    className="pill"
                                    onClick={() =>
                                      open(
                                        g.owner ? "return" : "withdraw",
                                        g.id,
                                      )
                                    }
                                  >
                                    {g.owner ? "Serahkan" : "Tarik"}
                                  </button>
                                </>
                              )}
                            </div>
                            <Activity
                              items={data.rows.filter((r) => r.plan === g.id)}
                              render={(items) => rows(items, true)}
                              masked={mask}
                            />
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </motion.div>
      </article>
      <nav inert={busy}>
        <a className="nav-logo" href="/">
          <img src="/ciko.svg" alt="" />
          Catet!
        </a>
        {[...tools].slice(1, 5).map((p, i) => (
          <button key={p} className="wide-link" onClick={() => go(p)}>
            {["Semua transaksi", "Anggaran", "Tagihan", "Utang"][i]}
          </button>
        ))}
        {menu.map((s, i) => {
          const I = symbols[i];
          return (
            <button
              aria-label={s}
              key={s}
              className={i === 2 ? "add" : page === s ? "sel" : ""}
              onClick={() =>
                i === 2 ? open(wallets.length ? "entry" : "wallet") : go(s)
              }
            >
              <I />
              {i === 2 ? "" : s}
            </button>
          );
        })}
      </nav>
      {notice}
      {!!fire && !reduce && (
        <div className="celebrate" key={fire}>
          {Array.from({ length: 38 }, (_, i) => (
            <motion.i
              key={i}
              style={{ background: palette[i % 5] }}
              animate={{
                x: Math.sin(i * 2.4) * (90 + 3 * i),
                y: [0, -130 + Math.cos(i) * 105, 100 + Math.cos(i) * 190],
                opacity: [1, 1, 0],
                rotate: i * 35,
              }}
              transition={{ duration: 0.8 }}
            />
          ))}
        </div>
      )}
    </main>
  );
}
