"use client";
import { ArrowDownLeft, ArrowLeftRight } from "lucide-react";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
const palette = [
  "#ff895f",
  "#9785f6",
  "#41cebd",
  "#ffbf23",
  "#acd55d",
  "#fa9dc0",
  "#82c5ff",
  "#dcc6ff",
];
const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");
const tau = 2 * Math.PI;
function slice(start: number, width: number) {
  const gap = Math.min(0.032, width * 0.12);
  const a = start + gap,
    b = start + width - gap;
  const r = Math.min(14, (b - a) * 36);
  const point = (v: number, t: number) =>
    [130 + v * Math.cos(t), 130 + v * Math.sin(t)].join(" ");
  const arc = (v: number, d: number) =>
    [
      v,
      v,
      0,
      +(b - a - (2 * r) / v > Math.PI),
      d,
      point(v, d ? b - r / v : a + r / v),
    ].join(" ");
  return [
    "M",
    point(120, a + r / 120),
    "A",
    arc(120, 1),
    "Q",
    point(120, b),
    point(120 - r, b),
    "L",
    point(92 + r, b),
    "Q",
    point(92, b),
    point(92, b - r / 92),
    "A",
    arc(92, 0),
    "Q",
    point(92, a),
    point(92 + r, a),
    "L",
    point(120 - r, a),
    "Q",
    point(120, a),
    point(120, a + r / 120),
    "Z",
  ].join(" ");
}
export default function Insight({
  categories,
  expense,
  income,
  previous,
  previousName,
}: {
  categories: { name: string; value: number }[];
  expense: number;
  income: number;
  previous: number;
  previousName: string;
}) {
  const [chosen, setChosen] = useState("");
  const reduce = useReducedMotion();
  const focus = categories.find((c) => c.name === chosen);
  const diff = previous
    ? Math.round(((expense - previous) * 100) / previous)
    : 0;
  const delta = !previous
    ? "Belum ada data pembanding"
    : !diff
      ? "Sama dengan " + previousName
      : Math.abs(diff) +
        "% " +
        (diff > 0 ? "naik" : "turun") +
        " dari " +
        previousName;
  const label = focus ? focus.name : "Total pengeluaran";
  const value = rp(focus?.value ?? expense);
  let offset = -Math.PI / 2;
  return (
    <div className="insights">
      <div className="ring-pane">
        <button
          type="button"
          className="spending-ring"
          aria-label="Tampilkan total pengeluaran"
          onClick={() => setChosen("")}
        >
          <svg
            viewBox="0 0 260 260"
            role="img"
            aria-label={label + " " + value}
          >
            {!expense && (
              <circle
                cx="130"
                cy="130"
                stroke="var(--raised)"
                strokeWidth="28"
                r="106"
              />
            )}
            {categories.map(({ name, value }, i) => {
              const width = (tau * value) / expense,
                start = offset;
              offset += width;
              return (
                <motion.path
                  key={name}
                  d={slice(start, width)}
                  fill={palette[i % palette.length]}
                  stroke="none"
                  strokeWidth={Math.min(2, width * 20)}
                  initial={reduce ? false : { opacity: 0, scale: 0.95 }}
                  animate={{
                    opacity: focus && name !== chosen ? 0.32 : 1,
                    scale: 1,
                  }}
                  transition={{ duration: reduce ? 0 : 0.3 }}
                />
              );
            })}
          </svg>
          <span className="ring-text">
            <span>{label}</span>
            <b
              style={{
                fontSize:
                  value.length > 13
                    ? "18px"
                    : value.length > 10
                      ? "22px"
                      : "28px",
              }}
            >
              {value}
            </b>
            <small>
              {focus
                ? ((focus.value * 100) / expense).toLocaleString("id-ID", {
                    maximumFractionDigits: 1,
                  }) + "% dari pengeluaran"
                : delta}
            </small>
          </span>
        </button>
      </div>
      <section>
        <div className="ring-sub">
          <div>
            <ArrowDownLeft />
            Masuk<b>{rp(income)}</b>
          </div>
          <div>
            <ArrowLeftRight />
            Selisih
            <b>
              {income < expense ? "−" : ""}
              {rp(Math.abs(income - expense))}
            </b>
          </div>
        </div>
        <h2>Per kategori</h2>
        {!expense && <p>Belum ada pengeluaran bulan ini.</p>}
        {categories.map(({ name, value }, i) => (
          <button
            className="slice-row"
            key={name}
            aria-pressed={name === chosen}
            onClick={() => setChosen(name === chosen ? "" : name)}
          >
            <span style={{ background: palette[i % palette.length] }} />
            <strong>{name}</strong>
            <div className="partTrack">
              <i
                style={{
                  width: (value * 100) / expense + "%",
                  background: palette[i % palette.length],
                }}
              />
            </div>
            <b>
              {rp(value)}
              <small>
                {((value * 100) / expense).toLocaleString("id-ID", {
                  maximumFractionDigits: 1,
                })}
                %
              </small>
            </b>
          </button>
        ))}
      </section>
    </div>
  );
}
