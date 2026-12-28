"use client";
import { useState, type ReactNode } from "react";
import {
  History,
  ChevronDown,
  Landmark,
  Wallet,
  HandCoins,
  ReceiptText,
  CalendarDays,
  TrendingUp,
  Scale,
} from "lucide-react";
import type { Data, Row } from "./Dashboard";
const rp = (v: number) =>
  (v < 0 ? "−" : "") + "Rp" + Math.abs(v).toLocaleString("id-ID");
const month = (value: string, short = false) =>
  new Date(value + "-01T12:00:00").toLocaleDateString(
    "id-ID",
    short ? { month: "short" } : { month: "long", year: "numeric" },
  );
export function Activity({
  items,
  render,
  wallet,
  masked,
}: {
  items: Row[];
  render: (rows: Row[]) => ReactNode;
  wallet?: string;
  masked: boolean;
}) {
  const [limit, more] = useState(5),
    [open, toggle] = useState(false);
  const visible = open
    ? items
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, limit)
    : [];
  return (
    <section className="ledgerPanel">
      <button
        type="button"
        className="panelToggle"
        aria-expanded={open}
        onClick={() => {
          toggle(!open);
          more(5);
        }}
      >
        <span className="panelIcon">
          <History />
        </span>
        <span>Riwayat</span>
        <small>{items.length} catatan</small>
        <ChevronDown />
      </button>
      {open && (
        <div className="panelBody">
          {!items.length ? (
            <p>Belum ada transaksi.</p>
          ) : (
            visible.map((r, i) => {
              const move =
                r.to && wallet
                  ? r.to === wallet
                    ? r.delta!
                    : -r.delta! + r.amount
                  : undefined;
              return (
                <div key={r.id}>
                  {r.date !== visible[i - 1]?.date && (
                    <h4>
                      {new Date(r.date + "T12:00:00").toLocaleDateString(
                        "id-ID",
                        { day: "numeric", month: "long", year: "numeric" },
                      )}
                    </h4>
                  )}
                  {render([
                    move === undefined
                      ? r
                      : {
                          ...r,
                          delta: move,
                          amount: move,
                          to: undefined,
                          category:
                            r.to === wallet
                              ? "Transfer masuk"
                              : "Transfer keluar" +
                                (!masked && r.amount < 0
                                  ? " · Admin " + rp(-r.amount)
                                  : ""),
                        },
                  ])}
                </div>
              );
            })
          )}
          {limit < items.length && (
            <button className="link" onClick={() => more(limit + 10)}>
              Tampilkan lebih banyak
            </button>
          )}
        </div>
      )}
    </section>
  );
}
export function Trends({ data }: { data: Data }) {
  const f = data.forecast!;
  const [selected, pick] = useState(""),
    [open, toggle] = useState(false);
  const item =
    f.flow.find((a) => a.month === selected) ?? f.flow[f.flow.length - 1];
  const max = Math.max(1, ...f.flow.flatMap((a) => [a.income, a.expense]));
  const parts = [
    {
      label: "Saldo seluruh dompet",
      value: data.wallets.reduce((n, w) => n + w.balance, 0),
      Icon: Wallet,
    },
    {
      label: "Piutang, talangan & patungan",
      value: data.debts.reduce(
        (n, d) => n + (d.kind === "Utang" ? 0 : d.left),
        0,
      ),
      Icon: HandCoins,
    },
    {
      label: "Sisa utang",
      value: -data.debts.reduce(
        (n, d) => n + (d.kind === "Utang" ? d.left : 0),
        0,
      ),
      Icon: ReceiptText,
    },
    {
      label: "Titipan di dompet",
      value: -data.plans.reduce((n, p) => n + (p.storage ? p.held : 0), 0),
      Icon: Landmark,
    },
  ];
  return (
    <div className="reportGrid">
      <section className="trends">
        <h2>Arus kas 6 bulan</h2>
        <div className="periodCaption">{month(item.month)}</div>
        <div className="trend-values" aria-live="polite">
          <div>
            <span>
              <i />
              Masuk
            </span>
            <b>{rp(item.income)}</b>
          </div>
          <div>
            <span>
              <i />
              Keluar
            </span>
            <b>{rp(item.expense)}</b>
          </div>
        </div>
        <div className="bars">
          {f.flow.map((a) => (
            <button
              key={a.month}
              aria-label={month(a.month)}
              aria-pressed={item === a}
              onClick={() => pick(a.month)}
            >
              <span>
                {[a.income, a.expense].map((v, i) => (
                  <i
                    key={i}
                    style={{
                      height: v ? "max(4px," + (100 * v) / max + "%)" : "3px",
                      opacity: v ? 1 : 0.2,
                    }}
                  />
                ))}
              </span>
              {month(a.month, true)}
            </button>
          ))}
        </div>
      </section>
      <section className="pulse">
        <h2>Bulan berjalan</h2>
        {[
          [CalendarDays, "Rata-rata per hari", f.average],
          [TrendingUp, "Proyeksi pengeluaran", f.projected],
          [ReceiptText, "Biaya admin", f.admin],
        ].map(([Icon, label, n]: any) => (
          <div key={label}>
            <Icon />
            {label}
            <b>{rp(n)}</b>
          </div>
        ))}
        <small>
          Proyeksi mengikuti rata-rata pengeluaran harian bulan ini.
        </small>
      </section>
      <section className="netPanel">
        <button
          type="button"
          className="panelToggle"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          <span className="panelIcon">
            <Scale />
          </span>
          <span>
            Aset bersih tercatat<small>Posisi saat ini</small>
          </span>
          <b>{rp(f.net)}</b>
          <ChevronDown />
        </button>
        {open && (
          <div className="panelBody">
            {parts.map(({ Icon, label, value }) => (
              <div key={label}>
                <Icon />
                {label}
                <b>{rp(value)}</b>
              </div>
            ))}
            <p>
              Tabungan sudah termasuk dalam saldo dompet. Titipan di luar dompet
              tidak dihitung.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
