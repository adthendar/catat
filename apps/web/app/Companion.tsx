"use client";
import { useState } from "react";
import { Modal, TextInput } from "@mantine/core";
import { Sparkles, ChartPie, PartyPopper, ChevronRight } from "lucide-react";
import type { Data } from "./Dashboard";
const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");
export function Companion({
  data,
  today,
  go,
  family,
}: {
  data: Data;
  today: string;
  go: (p: string) => void;
  family?: boolean;
}) {
  const [mode, set] = useState(""),
    [step, next] = useState(0),
    [question, ask] = useState(""),
    [annual, year] = useState(false);
  const f = data.forecast;
  if (!f) return null;
  const prefix = today.slice(0, annual && mode === "Catet Wrapped" ? 4 : 7);
  const period =
    prefix.length === 4
      ? prefix
      : new Date(today + "T12:00:00").toLocaleDateString("id-ID", {
          month: "long",
          year: "numeric",
        });
  const rows = data.rows.filter((r) => r.date.startsWith(prefix));
  const income = rows.reduce((n, r) => n + Math.max(r.amount, 0), 0);
  const out = rows.reduce((n, r) => n + Math.max(-r.amount, 0), 0);
  const days = new Set(rows.map((r) => r.date)).size;
  const totals = new Map<string, number>();
  for (const r of rows)
    if (r.amount < 0)
      totals.set(r.category, (totals.get(r.category) || 0) - r.amount);
  const top = [...totals].sort((a, b) => b[1] - a[1])[0];
  const due = data.schedules
    .filter((a) => !a.closed && a.flow === "out")
    .sort((a, b) => a.due.localeCompare(b.due));
  const tests: [string, boolean][] = [];
  if (income > 0)
    tests.push(["Pemasukan bulan ini menutup pengeluaran", income >= out]);
  if (data.wallets.some((w) => !w.archived))
    tests.push([
      "Saldo bebas menutup cadangan dan kewajiban hingga gajian",
      f.free >= f.floor + f.bills + f.loans,
    ]);
  if (f.budgets.length)
    tests.push([
      "Pengeluaran masih dalam semua anggaran aktif",
      f.budgets.every((b) => b.spent <= b.limit),
    ]);
  if (due.length || data.debts.some((d) => d.left))
    tests.push([
      "Tidak ada jadwal pengeluaran atau cicilan terbuka lewat tanggal",
      !due.some((a) => a.due < today) &&
        !data.debts.some((a) => a.left && a.due < today),
    ]);
  const score =
    tests.length >= 2 && days
      ? Math.round((tests.filter((t) => t[1]).length * 100) / tests.length)
      : null;
  const biggest = top ? top[0] + " · " + rp(top[1]) : "Belum ada pengeluaran";
  const slides = [
    ["Aktif mencatat", days + " hari"],
    ["Pemasukan", rp(income)],
    ["Pengeluaran terbesar", biggest],
    ["Selisih masuk dan keluar", rp(income - out)],
  ];
  const q = question.toLowerCase().trim();
  const match = [...totals].find(([k]) => q.includes(k.toLowerCase()));
  const answer = !q
    ? ""
    : /boros|terbesar/.test(q)
      ? biggest
      : /tagihan|jatuh tempo/.test(q)
        ? due.length
          ? due[0].name +
            " · " +
            rp(due[0].amount - due[0].paid) +
            " · " +
            due[0].due
          : "Belum ada tagihan aktif"
        : /aman|jatah/.test(q)
          ? rp(f.daily) + " per hari hingga gajian"
          : match
            ? match[0] + " · " + rp(match[1])
            : /pemasukan|uang masuk/.test(q)
              ? rp(income)
              : /keluar|belanja/.test(q)
                ? rp(out)
                : /selisih/.test(q)
                  ? rp(income - out)
                  : "Coba tanyakan pengeluaran terbesar, nama kategori, pemasukan, selisih, tagihan, atau jatah aman.";
  return (
    <>
      <div className="companion">
        {[
          ["Tanya Ciko", Sparkles],
          ["Kesehatan", ChartPie],
          ["Catet Wrapped", PartyPopper],
        ].map(([label, Icon]: any) => (
          <button
            type="button"
            key={label}
            onClick={() => {
              set(label);
              next(0);
              ask("");
              year(false);
            }}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
      </div>
      <Modal opened={!!mode} title={mode} onClose={() => set("")} centered>
        <div className="story">
          <small>
            {family ? "Keluarga" : "Pribadi"} · {period}
          </small>
          {mode === "Kesehatan" ? (
            <>
              <strong>
                {score === null ? "Data belum cukup" : score + " / 100"}
              </strong>
              <p>
                Skor ini menghitung persentase indikator yang terpenuhi dengan
                bobot sama. Perlu catatan bulan ini dan minimal dua indikator.
                Ini ringkasan catatan, bukan penilaian kredit.
              </p>
              {tests.map(([label, ok]) => (
                <div key={label}>
                  {ok ? "✅" : "⚠️"} {label}
                </div>
              ))}
              <button onClick={() => go("Rencana uang")}>
                Periksa rencana <ChevronRight />
              </button>
            </>
          ) : mode === "Tanya Ciko" ? (
            <>
              <TextInput
                label="Tanya catatan bulan ini"
                value={question}
                onChange={(e) => ask(e.currentTarget.value)}
                placeholder="Pengeluaran terbesar?"
              />
              {answer && <strong aria-live="polite">{answer}</strong>}
              {[
                "Paling boros di mana?",
                "Tagihan terdekat?",
                "Jatah aman hari ini?",
              ].map((x) => (
                <button key={x} onClick={() => ask(x)}>
                  {x}
                </button>
              ))}
              <small>
                Pencocokan kata kunci di perangkat. Pertanyaan tidak dikirim ke
                layanan AI.
              </small>
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  year(!annual);
                  next(0);
                }}
              >
                {annual ? "Lihat bulan ini" : "Lihat tahun ini"}
              </button>
              {days ? (
                <>
                  <section key={step} className={"storySlide slide" + step}>
                    <img src="/ciko.svg" alt="" />
                    <b>{slides[step][0]}</b>
                    <strong>{slides[step][1]}</strong>
                    <small>{step + 1} / 4</small>
                  </section>
                  <button onClick={() => next((step + 1) % 4)}>
                    {step === 3 ? "Ulangi" : "Lanjut"} <ChevronRight />
                  </button>
                </>
              ) : (
                <p>Belum ada catatan pada periode ini.</p>
              )}
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
export function Journey({
  data,
  act,
  go,
}: {
  data: Data;
  act: (op: string) => void;
  go: (page: string) => void;
}) {
  const ready = data.wallets.some((w) => !w.archived);
  return (
    <section className="journey">
      <b>
        {ready
          ? "Dompet siap. Yuk catat transaksi pertama!"
          : "Mulai dengan dompet sehari-hari"}
      </b>
      <p>
        {ready
          ? "Coba tulis “Kopi 15rb” dan periksa hasilnya."
          : "Masukkan saldo tunai, bank, atau e-money. Catet tidak perlu akses akun bank."}
      </p>
      {ready && (
        <button onClick={() => go("Catet kilat")}>
          Coba Kilat <ChevronRight />
        </button>
      )}
    </section>
  );
}
