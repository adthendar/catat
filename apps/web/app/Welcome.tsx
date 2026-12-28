"use client";
import { useState } from "react";
import { ArrowRight, Check, Wallet, Heart, Coins, Send } from "lucide-react";
import "./landing.css";
import { Appearance } from "./Appearance";
const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");
const examples = [
  ["Belanja pasar", 180000, "Hari ini"],
  ["Biaya sekolah", 450000, "3 hari lagi"],
  ["Internet rumah", 225000, "9 hari lagi"],
] as const;
export default function Welcome() {
  const [amount, setAmount] = useState(500000),
    [jump, setJump] = useState(0),
    [selected, setSelected] = useState(0);
  return (
    <div className="site">
      <div className="sky">
        <div className="site-nav">
          <a href="/" className="word">
            <img src="/ciko.svg" alt="" />
            Catet!
          </a>
          <a href="#fitur">Fitur</a>
          <a href="#simulasi">Coba hitung</a>
          <Appearance />
          <a className="black-link" href="/app">
            Masuk <ArrowRight />
          </a>
        </div>
        <div className="cloud a" />
        <div className="cloud b" />
        <div className="cloud c" />
        <h1>
          Duit ke mana?
          <br />
          Ciko bantu <em>catet.</em>
        </h1>
        <svg
          className="meadow"
          preserveAspectRatio="xMidYMax slice"
          viewBox="0 0 1440 440"
          aria-hidden="true"
        >
          <path
            fill="#8ace91"
            d="M0 160Q154 44 404 205T983 165Q1220 -8 1440 140V440H0Z"
          />
          <path
            fill="#9cdb66"
            d="M0 111Q330 132 578 290T1105 213Q1340 85 1440 137V440H0Z"
          />
          <g transform="translate(196 52)">
            <rect
              x="10"
              y="58"
              width="119"
              height="89"
              rx="11"
              fill="#fff2d4"
            />
            <path d="M-6 67L65 8Q72 2 79 9L148 67Z" fill="#f47450" />
            <path fill="#744053" d="M55 147v-30a16 16 0 0132 0v30Z" />
            <circle cx="69" cy="45" r="10" fill="#ffe385" />
          </g>
          {[150, 373, 1080, 1174, 1260].map((x, i) => (
            <g
              key={x}
              transform={
                "translate(" + x + " " + (125 + Math.cos(i * 2) * 30) + ")"
              }
            >
              <rect y="10" x="-6" width="12" height="67" fill="#855334" />
              <ellipse
                cy="-15"
                rx={i % 2 ? 33 : 43}
                ry={i % 2 ? 52 : 74}
                fill={i % 2 ? "#53b171" : "#439560"}
              />
            </g>
          ))}
          <path
            fill="#c5ed81"
            d="M0 216Q222 143 505 266T986 263Q1260 115 1440 200V440H0Z"
          />
        </svg>
        <button
          className="big-bird"
          aria-label="Beri Ciko koin"
          onClick={() => setJump((n) => n + 1)}
        >
          <span className="suncoin" key={jump}>
            Rp
          </span>
          <img src="/ciko.svg" alt="Ciko" />
        </button>
        <div className="meadow-bottom">
          <p>
            Dari uang jajan sampai tabungan keluarga. Lihat saldo yang bebas
            dipakai dan yang sudah punya tujuan.
          </p>
          <a className="black-link" href="/app?daftar=1">
            Mulai mencatat <ArrowRight />
          </a>
        </div>
      </div>
      <section id="fitur" className="feature-show">
        <p className="eyebrow">Catet! untuk kamu dan keluarga</p>
        <h2>
          Sendiri bisa.
          <br />
          Berdua juga bisa.
        </h2>
        <div className="phone-row">
          <div className="phone">
            <h3>Tabungan</h3>
            <p>Dana dialokasikan</p>
            <strong>{rupiah(amount)}</strong>
            {["HP baru", "Pendidikan", "Dana darurat"].map((s, i) => (
              <div className="demo-goal" key={s}>
                <Coins />
                {s}
                <div>
                  <i style={{ width: [30, 60, 80][i] + "%" }} />
                </div>
              </div>
            ))}
          </div>
          <div className="phone">
            <h3>Halo, Dinda!</h3>
            <div className="demo-hero">
              Saldo keluarga<strong>Rp4.250.000</strong>
              <img src="/ciko.svg" alt="" />
            </div>
            <div className="demo-actions">
              {[Wallet, Heart, Send, Coins].map((I, i) => (
                <span key={i}>
                  <I />
                </span>
              ))}
            </div>
            <p>Saldo bebas</p>
            <strong>{rupiah(4250000 - amount)}</strong>
            <div className="demo-streak">
              5 hari rajin mencatat <Check />
            </div>
          </div>
          <div className="phone">
            <h3>Titip Bayar</h3>
            <p>Dana titipan</p>
            <strong>Rp855.000</strong>
            <br />
            {examples.map(([s, n, t], i) => (
              <button
                key={s}
                className={"demo-bill d" + i}
                onClick={() => setSelected(i)}
              >
                {s}
                <b>{rupiah(n)}</b>
                {selected === i && <small>{t}</small>}
              </button>
            ))}
          </div>
        </div>
        <p className="caption">
          Pilih dompet pribadi atau ruang keluarga. Ajak pasangan dengan kode
          undangan dan pantau pengeluaran bersama.
        </p>
      </section>
      <section id="simulasi" className="simulate">
        <div>
          <p className="eyebrow">Simulasi tabungan</p>
          <h2>Mau sisihkan berapa?</h2>
          <p>
            Misalnya, saldo kamu Rp4.250.000. Geser untuk mencoba alokasi
            tabungan tanpa mengubah uang di akunmu.
          </p>
        </div>
        <div className="demo-range">
          <label htmlFor="range">Disisihkan</label>
          <strong>{rupiah(amount)}</strong>
          <input
            id="range"
            type="range"
            min="0"
            max="4250000"
            step="50000"
            value={amount}
            onChange={(e) => setAmount(+e.target.value)}
          />
          <p>Bebas dipakai</p>
          <strong>{rupiah(4250000 - amount)}</strong>
          <a className="black-link" href="/app?daftar=1">
            Buat akun <ArrowRight />
          </a>
        </div>
      </section>
      <footer>
        <a className="word" href="/">
          Catet!
        </a>
        <a href="/app">Buka aplikasi →</a>
      </footer>
    </div>
  );
}
