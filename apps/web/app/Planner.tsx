"use client";
import { useState, type FormEvent } from "react";
import {
  TextInput,
  Select,
  Autocomplete,
  NumberInput,
  Checkbox,
} from "@mantine/core";
import { DateField, Rupiah, builtins } from "./Fields";
import {
  ChevronRight,
  CalendarCheck,
  ArrowLeftRight,
  PiggyBank,
  Search,
  SlidersHorizontal,
  Zap,
  Mic,
} from "lucide-react";
import type { Data, Row } from "./Dashboard";
import "./planner.css";
import { quickAmount } from "./quickAmount";

type Schedule = {
  id: string;
  name: string;
  wallet: string;
  amount: number;
  paid: number;
  flow: string;
  due: string;
  closed: boolean;
  repeat: string;
  category: string;
};
type Debt = {
  id: string;
  owner: string;
  name: string;
  left: number;
  amount: number;
  kind: string;
  wallet: string;
  due: string;
};
type Budget = {
  category: string;
  spent: number;
  interval: string;
  limit: number;
  amount: number;
  roll: boolean;
  carry: number;
  first: string;
};
type Action = {
  method?: string;
  split?: { amount: number; category: string };
  type: string;
  flow?: string;
  recipient?: string;
  category?: string;
  amount: number;
  wallet?: string;
  name?: string;
  fee?: number;
  date?: string;
};
export type Planning = {
  settings: { payday: number; floor: number };
  schedules: Schedule[];
  debts: Debt[];
  actions: Record<string, { version: string; c: Action }>;
  revisions: { by: string; date: string; original: Action; voided: boolean }[];
  forecast?: {
    today: string;
    flow: { month: string; income: number; expense: number }[];
    net: number;
    admin: number;
    average: number;
    projected: number;
    safe: number;
    free: number;
    daily: number;
    floor: number;
    bills: number;
    loans: number;
    remaining: number;
    start: string;
    until: string;
    budgets: Budget[];
  };
};
const rpt: Record<string, string> = {
  once: "Sekali",
  day: "Harian",
  week: "Mingguan",
  month: "Bulanan",
  year: "Tahunan",
};
const options = (o: Record<string, string>) =>
  Object.entries(o).map(([value, label]) => ({ value, label }));
const rp = (n: number) =>
  n.toLocaleString("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  });
const date = (s: string) =>
  new Date(s).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const tools = [
  "Catet kilat",
  "Riwayat transaksi",
  "Anggaran",
  "Tagihan",
  "Utang & piutang",
  "Rencana uang",
];
const icons = [
  Zap,
  Search,
  PiggyBank,
  CalendarCheck,
  ArrowLeftRight,
  SlidersHorizontal,
];
export function Toolbox({
  data,
  go,
  mask,
}: {
  data: Data;
  go: (p: string) => void;
  mask: boolean;
}) {
  const f = data.forecast;
  if (!f) return null;
  const due = data.schedules
    .filter((a) => !a.closed)
    .sort((a, b) => a.due.localeCompare(b.due))[0];
  const alert = f.budgets.find((b) => b.spent >= 0.75 * b.limit);
  return (
    <section className="toolbox">
      <button className="daily" onClick={() => go(tools[5])}>
        <span>
          {f.safe < 0 ? "Kekurangan dana" : "Aman hari ini"}
          <b>{mask ? "••••••" : rp(f.safe < 0 ? -f.safe : f.daily)}</b>
        </span>
        <span>
          {f.remaining} hari lagi
          <br />
          Gajian {date(f.until)}
        </span>
        <ChevronRight />
      </button>
      <div>
        {tools.slice(0, 5).map((x, i) => {
          const I = icons[i];
          return (
            <button key={x} onClick={() => go(x)}>
              <I />
              {["Kilat", "Riwayat", "Budget", "Tagihan", "Utang"][i]}
            </button>
          );
        })}
      </div>
      {due && (
        <button className="cue" onClick={() => go(tools[3])}>
          {due.name} · {date(due.due)} <ChevronRight />
        </button>
      )}
      {alert && !mask && (
        <button className="cue" onClick={() => go(tools[2])}>
          {alert.category} mencapai{" "}
          {Math.floor((alert.spent * 100) / alert.limit)}% anggaran{" "}
          <ChevronRight />
        </button>
      )}
    </section>
  );
}
function download(data: Data, json = false) {
  const asCell = (v: string) =>
    '"' +
    (/^[=+@\-\t\r]/.test(v) && !/^-[0-9]+$/.test(v) ? "'" : "") +
    v.replaceAll('"', '""') +
    '"';
  const content = json
    ? JSON.stringify(data, null, 2)
    : "\uFEFF" +
      [
        [
          "Tanggal",
          "Nama",
          "Kategori",
          "Dompet",
          "Tujuan",
          "Pencatat",
          "Arus pendapatan",
          "Pergerakan",
        ],
        ...data.rows.map((r) => [
          r.date,
          r.name,
          r.category,
          r.method ?? "",
          ...[r.wallet, r.to].map(
            (k) => data.wallets.find((w) => w.id === k)?.name ?? "",
          ),
          r.by,
          String(r.amount),
          String(r.delta ?? r.amount),
        ]),
      ]
        .map((a) => a.map(asCell).join(";"))
        .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: json ? "application/json" : "text/csv;charset=utf-8",
    }),
  );
  a.download = json ? "catet.json" : "transaksi.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function parseText(text: string, data: Data) {
  const wallets = data.wallets.filter((w) => !w.archived);
  const lower = text.toLowerCase();
  const wallet =
    wallets.find((w) => lower.includes(w.name.toLowerCase())) ?? wallets[0];
  const amount = quickAmount(text);
  const income = /gaji|masuk|terima|bonus/.test(lower);
  const category =
    data.categories.find((c) => lower.includes(c.name.toLowerCase()))?.name ??
    (income
      ? "Gaji"
      : /bakso|makan|kopi|nasi|sarapan|ayam/.test(lower)
        ? "Makan"
        : /bensin|parkir|ojek|gojek/.test(lower)
          ? "Transportasi"
          : /belanja|beli/.test(lower)
            ? "Belanja"
            : "Lainnya");
  return {
    name: text,
    amount: amount || 0,
    flow: income ? "in" : "out",
    category,
    wallet: wallet?.id,
  };
}
export function Planner({
  storageKey,
  page,
  data,
  today,
  save,
  focus,
}: {
  storageKey: string;
  page: string;
  data: Data;
  today: string;
  save: (c: Record<string, unknown>) => Promise<void>;
  focus: string;
}) {
  const [favorites, pin] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || "[]");
    } catch {
      return [];
    }
  });
  const [preset, choose] = useState("");
  const mode = tools.indexOf(page);
  const [filter, setFilter] = useState(""),
    [wid, setWid] = useState<string | null>(null),
    [limit, setLimit] = useState(
      Math.max(25, data.rows.findIndex((r) => r.id === focus) + 1),
    ),
    [amount, setAmount] = useState(0),
    [form, open] = useState(""),
    [key, setKey] = useState(focus),
    [raw, text] = useState(""),
    [draft, preview] = useState<Partial<Action>>({}),
    [warning, warn] = useState("");
  const wallets = data.wallets.filter((w) => !w.archived),
    f = data.forecast;
  if (!f) return <p>Memuat…</p>;
  const schedules = data.schedules
    .filter((a) => !a.closed)
    .sort((a, b) => a.due.localeCompare(b.due));
  const action = data.actions[key],
    c = action?.c;
  const rows = data.rows.filter(
    (r) =>
      (!wid || r.wallet === wid || r.to === wid) &&
      [
        r.name,
        r.category,
        r.method ?? "",
        r.by,
        r.date,
        String(Math.abs(r.delta ?? r.amount)),
      ]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  const cats = [
    ...new Set([
      ...builtins.out,
      ...builtins.in,
      ...data.categories.map((c) => c.name),
      ...data.rows.map((r) => r.category),
    ]),
  ];
  const walletOptions = wallets.map((w) => ({ value: w.id, label: w.name }));
  const wallet = (v?: string) => (
    <Select
      required
      allowDeselect={false}
      label="Dompet"
      name="wallet"
      data={walletOptions}
      defaultValue={v ?? wallets[0]?.id}
    />
  );
  const num = (v?: number, min = 1, name = "amount", label = "Nominal") => (
    <Rupiah name={name} label={label} value={v} min={min} lock={false} />
  );
  const category = (v?: string) => (
    <Autocomplete
      name="category"
      label="Kategori"
      data={cats}
      defaultValue={v}
      maxLength={70}
      required
    />
  );
  const name = (v?: string) => (
    <TextInput
      required
      name="name"
      label="Keterangan"
      maxLength={70}
      defaultValue={v}
    />
  );
  const dateInput = (v = today) => (
    <DateField name="date" label="Tanggal" initial={v} max={today} />
  );
  const flow = (v = "out") => (
    <Select
      required
      name="flow"
      label="Jenis"
      defaultValue={v}
      data={options({ out: "Pengeluaran", in: "Pemasukan" })}
    />
  );
  const submit =
    (type: string, extra: Record<string, unknown> = {}) =>
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const values: Record<string, unknown> = Object.fromEntries(
        new FormData(e.currentTarget),
      );
      for (const k of ["amount", "payday", "floor", "actual", "fee"])
        if (k in values)
          values[k] = Number(String(values[k]).replaceAll(".", ""));
      if (type === "budget") values.roll = !!values.roll;
      if (type === "adjust")
        values.expected = wallets.find((w) => w.id === values.wallet)?.balance;
      if (
        type === "void" &&
        !confirm("Batalkan seluruh transaksi beserta biaya terkait?")
      )
        return;
      const cmd =
        type === "revise" || type === "void"
          ? {
              type: "revise",
              ref: key,
              version: action.version,
              ...(type === "revise" ? { changes: values } : {}),
            }
          : { type, ...values, ...extra };
      try {
        await save(cmd);
      } catch {
        return;
      }
      open("");
      setKey("");
      text("");
      preview({});
      warn("");
    };
  const button = (title = "Simpan") => <button className="cta">{title}</button>;
  const toggle = (v: string, label: string) => (
    <button className="cta" onClick={() => open(form === v ? "" : v)}>
      {form === v ? "Tutup" : label}
    </button>
  );
  const repeat = (budget = false) => (
    <Select
      label="Periode"
      name={budget ? "interval" : "repeat"}
      data={options(
        budget ? { day: "Harian", week: "Mingguan", month: "Bulanan" } : rpt,
      )}
      defaultValue={
        budget
          ? "month"
          : preset === "THR"
            ? "year"
            : preset === "Kondangan"
              ? "once"
              : "month"
      }
      required
    />
  );
  const summary = (n: number) => <b>{rp(n)}</b>;
  const upcoming = (due: string) =>
    due < today ? "Terlambat" : due === today ? "Hari ini" : date(due);
  const remaining = f.safe - amount;
  const rowDetail = (r: Row) => (
    <details
      className="line"
      key={r.id}
      open={key === r.id}
      onToggle={(e) => {
        if (e.currentTarget.open) {
          setKey(r.id);
          open("");
        } else if (key === r.id) setKey("");
      }}
    >
      <summary>
        <span>
          {r.name}
          <small>
            {date(r.date)} · {r.by} · {r.category} {r.method}
          </small>
        </span>
        {summary(r.delta ?? r.amount)}
      </summary>
      {key === r.id && action && c && (
        <>
          <p>
            {data.wallets.find((w) => w.id === c.wallet)?.name}{" "}
            {c.split &&
              " · Total " +
                rp(c.amount) +
                " · " +
                c.split.category +
                " " +
                rp(c.split.amount)}
            {c.fee ? " · Admin " + rp(c.fee) : ""}
          </p>
          {c.type === "entry" && !c.split && (
            <button
              className="pill"
              onClick={() => {
                preview(c);
                open("duplicate");
              }}
            >
              Catat lagi hari ini
            </button>
          )}
          {["entry", "send", "transfer"].includes(c.type) && (
            <>
              <button
                className="pill"
                onClick={() => open(form === "edit" ? "" : "edit")}
              >
                Koreksi
              </button>
              {form === "edit" && (
                <form onSubmit={submit("revise")}>
                  {num(c.amount)}
                  {c.type === "entry" && name(c.name)}
                  {c.type === "send" && (
                    <TextInput
                      label="Penerima"
                      required
                      name="recipient"
                      defaultValue={c.recipient}
                    />
                  )}
                  {c.type !== "transfer" &&
                    category(c.category ?? "Kirim uang")}
                  {wallet(c.wallet)}
                  {c.type !== "entry" && num(c.fee, 0, "fee", "Biaya admin")}
                  {dateInput(c.date)}
                  {button("Simpan koreksi")}
                </form>
              )}
            </>
          )}
          <form onSubmit={submit("void")}>
            <button className="link">Batalkan transaksi</button>
          </form>
        </>
      )}
      {!action && key === r.id && (
        <small>Buka transaksi utama untuk koreksi.</small>
      )}
    </details>
  );
  function speak() {
    const Speech =
      (window as any).SpeechRecognition ??
      (window as any).webkitSpeechRecognition;
    if (!Speech) {
      warn("Dikte belum tersedia di browser ini.");
      return;
    }
    if (
      !confirm(
        "Gunakan pengenal suara browser? Audio dapat diproses oleh penyedia browser.",
      )
    )
      return;
    const recog = new Speech();
    recog.lang = "id-ID";
    recog.onresult = (e: any) => {
      text(e.results[0][0].transcript);
      warn("");
    };
    recog.onerror = () => warn("Suara belum terbaca. Coba ketik.");
    recog.start();
    warn("Mendengarkan…");
  }
  const quick = (
    <form key={JSON.stringify(draft)} onSubmit={submit("entry")}>
      {num(draft.amount || undefined)}
      {flow(draft.flow)}
      {category(draft.category)}
      {wallet(draft.wallet)}
      {name(draft.name)}
      {dateInput()}
      {button("Catat sekarang")}
    </form>
  );
  return (
    <section className="planner">
      {mode === 0 && (
        <>
          <p>
            Tulis satu transaksi. Harga seperti “Bakso 15rb, es teh 5rb”
            dijumlahkan ke satu kategori.
          </p>
          <TextInput
            label="Catatan singkat"
            placeholder="Bakso 15rb pakai GoPay"
            value={raw}
            maxLength={70}
            onChange={(e) => text(e.target.value)}
            rightSection={
              <button type="button" aria-label="Dikte" onClick={speak}>
                <Mic />
              </button>
            }
          />
          {warning && <p>{warning}</p>}
          <button
            className="cta"
            onClick={() => {
              if (/transfer|titip|sisih|pinjam|utang/i.test(raw))
                return warn(
                  "Untuk pemindahan uang, gunakan menu khusus supaya saldo tepat.",
                );
              warn(
                quickAmount(raw)
                  ? ""
                  : "Nominal belum jelas. Isi totalnya di bawah.",
              );
              preview(parseText(raw, data));
              open("quick");
            }}
          >
            Periksa dulu
          </button>
          {form !== "quick" && (
            <>
              <h2>Catat lagi</h2>
              {Object.entries(data.actions)
                .reverse()
                .filter(
                  ([, a]) =>
                    a.c.type === "entry" &&
                    !a.c.split &&
                    wallets.some((w) => w.id === a.c.wallet),
                )
                .sort(
                  ([a], [b]) =>
                    Number(favorites.includes(b)) -
                    Number(favorites.includes(a)),
                )
                .slice(0, 6 + favorites.length)
                .map(([id, a]) => (
                  <div className="pinned" key={id}>
                    <button
                      aria-label={"Favorit " + a.c.name}
                      aria-pressed={favorites.includes(id)}
                      onClick={() => {
                        const next = favorites.includes(id)
                          ? favorites.filter((k) => k !== id)
                          : [id, ...favorites];
                        try {
                          localStorage.setItem(
                            storageKey,
                            JSON.stringify(next),
                          );
                          pin(next);
                        } catch {
                          warn("Favorit tidak dapat disimpan");
                        }
                      }}
                    >
                      {favorites.includes(id) ? "★" : "☆"}
                    </button>
                    <button
                      className="line"
                      key={id}
                      onClick={() => {
                        preview(a.c);
                        open("quick");
                      }}
                    >
                      {a.c.name}
                      {summary(a.c.amount)}
                    </button>
                  </div>
                ))}
            </>
          )}
        </>
      )}
      {(form === "quick" || form === "duplicate") && quick}
      {mode === 1 && (
        <>
          <TextInput
            label="Cari transaksi"
            placeholder="Nama, kategori, tanggal, nominal…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <Select
            data={walletOptions}
            placeholder="Semua dompet"
            clearable
            value={wid}
            onChange={setWid}
          />
          <div className="chips">
            <button className="pill" onClick={() => download(data)}>
              Ekspor CSV
            </button>
            <button className="pill" onClick={() => download(data, true)}>
              Ekspor JSON
            </button>
          </div>
          <small>
            Ekspor memuat seluruh ruang aktif. Simpan berkas secara pribadi.
          </small>
          {rows.slice(0, limit).map(rowDetail)}
          {!rows.length && <p>Belum ada hasil.</p>}
          {rows.length > limit && (
            <button className="pill" onClick={() => setLimit(limit + 25)}>
              Muat lagi
            </button>
          )}
          <details>
            <summary>Jejak perubahan ({data.revisions.length})</summary>
            {data.revisions.map((r, i) => (
              <p key={i}>
                {date(r.date)} · {r.by} · {r.voided ? "Pembatalan" : "Koreksi"}{" "}
                · {r.original.name ?? r.original.type} ·{" "}
                {rp(r.original.amount ?? 0)}
              </p>
            ))}
          </details>
        </>
      )}

      {mode === 2 && (
        <>
          <p>
            Periode gajian {date(f.start)} hingga sebelum {date(f.until)}.
            Anggaran adalah batas belanja dan tidak mengunci saldo.
          </p>
          {toggle("budget", "Atur anggaran")}
          {form === "budget" && (
            <form onSubmit={submit("budget")}>
              {category()}
              {num(undefined, 0, "amount", "Batas (0 untuk hapus)")}
              {repeat(true)}
              <Checkbox
                name="roll"
                label="Teruskan sisa bersih periode sebelumnya"
              />
              <small>Kategori yang sama memperbarui batasnya.</small>
              {button()}
            </form>
          )}
          {f.budgets.map((b) => {
            const ratio = b.spent / b.limit;
            return (
              <div className="budget" key={b.category}>
                <div className="flex">
                  <strong>{b.category}</strong>
                  {Math.floor(ratio * 100)}%
                </div>
                <progress
                  max={1}
                  value={ratio}
                  style={{
                    accentColor:
                      ratio >= 0.9
                        ? "#df4929"
                        : ratio >= 0.75
                          ? "#efa900"
                          : "#13876e",
                  }}
                />
                <small>
                  {rpt[b.interval]} · sejak {date(b.first)} · {rp(b.spent)} dari{" "}
                  {rp(b.limit)}
                </small>
                <b>
                  {ratio > 1 ? "Melebihi " : "Tersisa "}
                  {rp(Math.abs(b.limit - b.spent))}
                </b>
              </div>
            );
          })}
        </>
      )}
      {mode === 3 && (
        <>
          <p>
            Konfirmasi pembayaran atau penerimaan setiap periode. Saldo berubah
            setelah dikonfirmasi.
          </p>
          <div className="preset">
            {["Arisan", "THR", "Zakat", "Kondangan", "PayLater"].map((x) => (
              <button
                type="button"
                key={x}
                aria-pressed={preset === x && form === "schedule"}
                onClick={() => {
                  choose(x);
                  open("schedule");
                }}
              >
                {x}
              </button>
            ))}
          </div>
          {preset && form === "schedule" && (
            <p>
              {
                {
                  Arisan:
                    "Setoran bulanan. Untuk giliran menerima, ganti jenis menjadi pemasukan.",
                  THR: "Catat penerimaan tahunan. Ubah jenis untuk THR yang diberikan.",
                  Zakat:
                    "Isi nominal yang telah kamu tentukan dan sesuaikan periode.",
                  Kondangan:
                    "Isi nama acara. Pilih pemasukan untuk amplop yang diterima.",
                  PayLater:
                    "Isi cicilan termasuk biaya. Tutup jadwal setelah cicilan terakhir.",
                }[preset]
              }
            </p>
          )}
          {toggle("schedule", "Jadwalkan transaksi")}
          {form === "schedule" && (
            <form key={preset} onSubmit={submit("schedule")}>
              {name(preset)}
              {num()}
              {wallet()}
              {flow(preset === "THR" ? "in" : "out")}
              {category(preset || "Tagihan")}
              <DateField
                name="due"
                label="Jatuh tempo"
                initial={today}
                min={today}
              />
              {repeat()}
              {button()}
            </form>
          )}
          <div className="deck">
            {[...schedules, ...data.schedules.filter((a) => a.closed)].map(
              (a, i) => (
                <details
                  className={
                    "stacked " + (a.closed ? "completed" : "shade" + (i % 6))
                  }
                  key={a.id}
                >
                  <summary>
                    <span className="plan-badge">
                      <CalendarCheck />
                    </span>
                    <span>
                      <strong>{a.name}</strong>
                      <small>
                        {rpt[a.repeat]} · {a.flow === "in" ? "Masuk" : "Keluar"}
                      </small>
                    </span>
                    <span>
                      {summary(a.amount - a.paid)}
                      <small>
                        {a.closed
                          ? a.amount === a.paid
                            ? "Lunas"
                            : "Dihentikan"
                          : upcoming(a.due)}
                      </small>
                    </span>
                  </summary>
                  <div className="inside-stack">
                    <p>
                      {wallets.find((w) => w.id === a.wallet)?.name} ·{" "}
                      {date(a.due)} · {a.category}
                    </p>
                    {!a.closed && (
                      <form
                        key={a.due + a.paid}
                        onSubmit={submit("settle", { ref: a.id, due: a.due })}
                      >
                        {num(a.amount - a.paid)}
                        {dateInput()}
                        {button(
                          a.flow === "in" ? "Sudah diterima" : "Sudah dibayar",
                        )}
                        <button
                          type="button"
                          className="link"
                          onClick={() => {
                            if (confirm("Hentikan jadwal ini?"))
                              save({ type: "stop", ref: a.id });
                          }}
                        >
                          Hentikan jadwal
                        </button>
                      </form>
                    )}
                    {data.rows
                      .filter((r) => r.plan === a.id)
                      .map((r) => (
                        <p key={r.id}>
                          {date(r.date)} · {rp(r.amount)} · {r.by}
                        </p>
                      ))}
                  </div>
                </details>
              ),
            )}
          </div>
        </>
      )}
      {mode === 4 && (
        <>
          <p>
            Utang menambah uang di dompet. Piutang, talangan dan bagian teman
            yang kamu bayarkan mengurangi uang di dompet. Pokok pinjaman
            dipisahkan dari pengeluaran.
          </p>
          {toggle("debt", "Tambah catatan")}
          {form === "debt" && (
            <form onSubmit={submit("debt")}>
              <Select
                label="Jenis"
                name="kind"
                required
                defaultValue="Piutang"
                data={["Utang", "Piutang", "Talangan", "Patungan"]}
              />
              <TextInput required name="owner" label="Nama pihak lain" />
              {name()}
              {num()}
              {wallet()}
              {dateInput()}
              <DateField name="due" initial={today} label="Jatuh tempo" />
              {button()}
            </form>
          )}
          {data.debts.map((d) => (
            <details key={d.id} className="line">
              <summary>
                <span>
                  {d.owner} · {d.kind}
                  <small>
                    {d.name} · {d.left ? upcoming(d.due) : "Lunas"}
                  </small>
                </span>
                {summary(d.left)}
              </summary>
              <p>
                Awal {rp(d.amount)} · Terbayar {rp(d.amount - d.left)}
              </p>
              {!!d.left && (
                <form key={d.left} onSubmit={submit("repay", { ref: d.id })}>
                  {num(d.left)}
                  {wallet(d.wallet)}
                  {dateInput()}
                  {button(
                    d.kind === "Utang" ? "Bayar utang" : "Terima pembayaran",
                  )}
                </form>
              )}
            </details>
          ))}
        </>
      )}
      {mode === 5 && (
        <>
          <section className="budget">
            <small>Hingga sebelum {date(f.until)}</small>
            <h2>
              {f.safe < 0 ? "Kurang " : "Aman "}
              {rp(Math.abs(f.safe))}
            </h2>
            {Object.entries({
              "Saldo bebas": f.free,
              "Saldo minimum": f.floor,
              Tagihan: f.bills,
              "Utang jatuh tempo": f.loans,
            }).map(([k, v]) => (
              <p className="flex" key={k}>
                {k}
                {summary(v)}
              </p>
            ))}
            <small>
              Estimasi berdasarkan catatan saat ini. Pemasukan mendatang belum
              dihitung.
            </small>
          </section>
          <h2>Kalau beli sekarang?</h2>
          <NumberInput
            label="Harga barang"
            min={0}
            max={999999999999}
            thousandSeparator="."
            decimalSeparator=","
            allowDecimal={false}
            onChange={(v) => setAmount(Number(v) || 0)}
          />
          <p className="budget">
            {remaining < 0
              ? "Kekurangan " + rp(-remaining)
              : "Sisa " +
                rp(remaining) +
                " · " +
                rp(Math.floor(remaining / f.remaining)) +
                " per hari"}
          </p>
          {toggle("settings", "Atur gajian")}
          {form === "settings" && (
            <form onSubmit={submit("settings")}>
              <NumberInput
                label="Tanggal gajian (1–31)"
                name="payday"
                required
                min={1}
                max={31}
                defaultValue={data.settings.payday}
              />
              {num(f.floor, 0, "floor", "Saldo minimum tambahan")}
              {button()}
            </form>
          )}
          {toggle("adjust", "Cocokkan saldo")}
          {form === "adjust" && (
            <form onSubmit={submit("adjust")}>
              {wallet()}
              {num(undefined, 0, "actual", "Saldo aktual termasuk titipan")}
              <p>
                Selisih dicatat sebagai penyesuaian hari ini di luar penghasilan
                dan pengeluaran.
              </p>
              {button("Sesuaikan saldo")}
            </form>
          )}
        </>
      )}
    </section>
  );
}
