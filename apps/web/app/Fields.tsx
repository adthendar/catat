"use client";
import { useState } from "react";
import {
  Select,
  TextInput,
  NumberInput,
  PasswordInput,
  SegmentedControl,
  FileButton,
  Modal,
  Button,
} from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import "dayjs/locale/id";
import {
  Calculator,
  CalendarDays,
  Wallet,
  Mail,
  LockKeyhole,
  UserRound,
  NotebookPen,
  Tag,
  Plus,
  Check,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronDown,
  ImagePlus,
  X,
  Landmark,
  Banknote,
  Smartphone,
  Users,
} from "lucide-react";

const banks = [
  ["bca", "BCA"],
  ["bri-new", "BRI"],
  ["mandiri", "Mandiri"],
  ["bni", "BNI"],
  ["bsi", "BSI"],
  ["btn-new", "BTN"],
  ["cimb-niaga", "CIMB Niaga"],
  ["danamon", "Danamon"],
  ["permata-bank-new", "PermataBank"],
  ["bank-maybank-indonesia", "Maybank"],
];
const digital = [
  ["gopay", "GoPay"],
  ["dana", "DANA"],
  ["ovo-new", "OVO"],
  ["shopeepay", "ShopeePay"],
  ["linkaja", "LinkAja"],
  ["bca-flazz", "Flazz"],
  ["bri-brizzi", "BRIZZI"],
  ["bni-tapcash", "TapCash"],
  ["mandiri-e-money", "Mandiri e-money"],
];
type W = { name: string; kind: string; logo?: string | null };
const presets = (kind: string) =>
  kind === "Bank" ? banks : kind === "E-money" ? digital : [];
const lookup = (k: string, n: string) =>
  presets(k).find(
    ([, label]) => n.trim().toLowerCase() === label.toLowerCase(),
  )?.[0];
function Badge({ src, alt = "" }: { src: string; alt?: string }) {
  return (
    <span className="brand-logo">
      <img
        src={src.startsWith("data:image/") ? src : "/logos/" + src + ".svg"}
        alt={alt}
      />
    </span>
  );
}
export function WalletIcon({ wallet }: { wallet: W }) {
  const logo =
    wallet.logo === undefined ? lookup(wallet.kind, wallet.name) : wallet.logo;
  return logo ? (
    <Badge src={logo} alt={wallet.name} />
  ) : (
    <span className="brand-logo">
      {wallet.kind === "Bank" ? (
        <Landmark />
      ) : wallet.kind === "E-money" ? (
        <Smartphone />
      ) : (
        <Banknote />
      )}
    </span>
  );
}
export function Credentials({ register }: { register: boolean }) {
  return (
    <>
      <TextInput
        name="email"
        type="email"
        label="Email"
        leftSection={<Mail />}
        placeholder="nama@email.com"
        autoComplete="email"
        required
      />
      <PasswordInput
        label="Kata sandi"
        name="password"
        leftSection={<LockKeyhole />}
        minLength={8}
        maxLength={100}
        required
        visibilityToggleButtonProps={{
          "aria-label": "Tampilkan atau sembunyikan kata sandi",
        }}
        placeholder="Minimal 8 karakter"
        autoComplete={register ? "new-password" : "current-password"}
      />
    </>
  );
}
export function Field({ name, label }: { name: string; label: string }) {
  const person = [
    "Nama panggilan",
    "Nama penitip",
    "Penerima pembayaran",
  ].includes(label);
  return (
    <TextInput
      name={name}
      label={label}
      placeholder={
        (
          {
            Catatan: "Misalnya, iuran pengajian",
            "Nama tujuan": "Misalnya, uang kuliah",
            Keperluan: "Misalnya, seragam sekolah",
            "Nama keluarga baru": "Misalnya, Rumah kita",
            "Kode dari pasangan": "Tempel kode undangan",
          } as Record<string, string>
        )[label] || label
      }
      required
      maxLength={70}
      leftSection={
        person ? (
          <UserRound />
        ) : label.includes("keluarga") ? (
          <Users />
        ) : (
          <NotebookPen />
        )
      }
    />
  );
}
export function Rupiah({
  name,
  label,
  value,
  min,
  lock,
}: {
  name: string;
  label: string;
  value?: number;
  min: number;
  lock: boolean;
}) {
  const [opened, open] = useState(false);
  const [current, set] = useState<string | number>(value ?? "");
  const [left, L] = useState<string | number>(""),
    [right, R] = useState<string | number>(""),
    [op, O] = useState("+");
  const a = Number(left),
    b = Number(right);
  const total =
    op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : a / b;
  const valid =
    left !== "" &&
    right !== "" &&
    Number.isSafeInteger(total) &&
    total >= min &&
    total <= 999999999999;
  return (
    <>
      <NumberInput
        value={current}
        onChange={set}
        rightSection={
          !lock && (
            <button
              type="button"
              className="calcIcon"
              aria-label={"Hitung " + label}
              onClick={() => {
                L(current);
                R("");
                O("+");
                open(true);
              }}
            >
              <Calculator size={19} />
            </button>
          )
        }
        name={name}
        label={label}
        leftSection={<strong>Rp</strong>}
        inputMode="numeric"
        maxLength={15}
        min={min}
        max={999999999999}
        allowNegative={false}
        allowDecimal={false}
        thousandSeparator="."
        decimalSeparator=","
        hideControls
        placeholder="0"
        readOnly={lock}
        required
        description={
          lock ? "Saldo awal terkunci karena sudah ada aktivitas." : undefined
        }
      />
      <Modal
        opened={opened}
        onClose={() => open(false)}
        centered
        title="Kalkulator rupiah"
      >
        <div className="calcBox">
          <NumberInput
            label="Nilai awal"
            value={left}
            onChange={L}
            allowNegative={false}
            allowDecimal={false}
            thousandSeparator="."
            decimalSeparator=","
            max={999999999999}
            hideControls
          />
          <SegmentedControl
            fullWidth
            data={["+", "−", "×", "÷"]}
            value={op}
            onChange={O}
          />
          <NumberInput
            label="Nilai kedua"
            value={right}
            onChange={R}
            allowNegative={false}
            allowDecimal={false}
            thousandSeparator="."
            decimalSeparator=","
            max={999999999999}
            hideControls
          />
          <strong aria-live="polite">
            {valid
              ? "Rp" + total.toLocaleString("id-ID")
              : left === "" || right === ""
                ? "Lengkapi kedua nilai"
                : "Hasil harus berupa rupiah bulat dalam batas nominal."}
          </strong>
          <Button
            type="button"
            disabled={!valid}
            onClick={() => {
              set(total);
              open(false);
            }}
          >
            Pakai hasil
          </Button>
        </div>
      </Modal>
    </>
  );
}
export function DateField({
  name,
  label,
  initial,
  min,
  max,
}: {
  name: string;
  label: string;
  initial: string;
  min?: string;
  max?: string;
}) {
  return (
    <DatePickerInput
      label={label}
      name={name}
      locale="id"
      valueFormat="dddd, D MMMM YYYY"
      firstDayOfWeek={1}
      defaultValue={max && initial > max ? max : initial}
      minDate={min}
      maxDate={max}
      required
      leftSection={<CalendarDays />}
      rightSection={<ChevronDown />}
      popoverProps={{ position: "bottom-start", shadow: "md" }}
    />
  );
}
export function WalletPicker({
  wallets,
  name,
  label,
}: {
  wallets: (W & { id: string; balance: number; reserved: number })[];
  name: string;
  label: string;
}) {
  const [selected, select] = useState<string | null>(
    wallets[name === "to" ? 1 : 0]?.id,
  );
  const current = wallets.find((x) => x.id === selected);
  return (
    <Select
      name={name}
      label={label}
      searchable
      allowDeselect={false}
      required
      value={selected}
      onChange={select}
      nothingFoundMessage="Dompet tidak ditemukan"
      placeholder="Cari dompet"
      leftSectionWidth={68}
      leftSection={current ? <WalletIcon wallet={current} /> : <Wallet />}
      data={wallets.map((w) => ({ value: w.id, label: w.name }))}
      renderOption={({ option }) => {
        const w = wallets.find((x) => x.id === option.value)!;
        return (
          <div className="account-option">
            <WalletIcon wallet={w} />
            <div>
              {w.name}
              <small>
                Saldo bebas Rp{(w.balance - w.reserved).toLocaleString("id-ID")}
              </small>
            </div>
            {selected === w.id && <Check />}
          </div>
        );
      }}
      description={
        current
          ? "Saldo bebas Rp" +
            (current.balance - current.reserved).toLocaleString("id-ID")
          : undefined
      }
    />
  );
}
async function resize(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 2 * 1024 * 1024
  )
    throw Error("Pilih PNG, JPG atau WebP hingga 2 MB.");
  const image = await createImageBitmap(file).catch(() => {
    throw Error("Gambar tidak terbaca.");
  });
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 240 / image.width, 128 / image.height);
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/webp", 0.86);
    if (url.length > 48000)
      throw Error("Logo terlalu detail. Pilih gambar yang lebih kecil.");
    return url;
  } finally {
    image.close();
  }
}
export function WalletFields({ wallet }: { wallet?: W }) {
  const [kind, setKind] = useState(wallet?.kind ?? "Bank");
  const [name, setName] = useState(wallet?.name ?? "");
  const [logo, setLogo] = useState(
    wallet?.logo === undefined ? lookup(kind, name) : wallet.logo,
  );
  const [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const opts = presets(kind);
  function choose(src: string, label: string) {
    const auto = !name.trim() || opts.some(([, n]) => n === name);
    if (auto) setName(label);
    setLogo(src);
    setError("");
  }
  return (
    <>
      <input type="hidden" name="logo" value={logo || ""} />
      <SegmentedControl
        aria-label="Jenis dompet"
        name="kind"
        fullWidth
        value={kind}
        disabled={loading}
        onChange={(k) => {
          if (opts.some(([, n]) => n === name)) setName("");
          setKind(k);
          setLogo(null);
          setError("");
        }}
        data={[
          {
            value: "Bank",
            label: (
              <span>
                <Landmark />
                Bank
              </span>
            ),
          },
          {
            value: "E-money",
            label: (
              <span>
                <Smartphone />
                E-money
              </span>
            ),
          },
          {
            value: "Tunai",
            label: (
              <span>
                <Banknote />
                Tunai
              </span>
            ),
          },
        ]}
      />
      {!!opts.length && (
        <section className="catalog">
          <div className="flex">
            <b>{kind === "Bank" ? "Pilih bank" : "Pilih e-money"}</b>
            <small>Opsional</small>
          </div>
          <div className="brand-grid">
            {opts.map(([src, label]) => (
              <button
                key={src}
                aria-label={label}
                aria-pressed={logo === src}
                type="button"
                disabled={loading}
                onClick={() => choose(src, label)}
              >
                <Badge src={src} />
                {label === "PermataBank" ? "Permata" : label}
                {logo === src && <Check />}
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="logo-tools" aria-busy={loading}>
        {logo && <Badge src={logo} alt="Logo terpilih" />}
        <FileButton
          accept="image/png,image/jpeg,image/webp"
          onChange={async (file) => {
            if (!file) return;
            setLoading(true);
            setError("");
            try {
              setLogo(await resize(file));
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setLoading(false);
            }
          }}
        >
          {(props) => (
            <button
              {...props}
              type="button"
              disabled={loading}
              className="upload"
            >
              <ImagePlus />
              {loading ? "Memuat…" : "Unggah logo sendiri"}
            </button>
          )}
        </FileButton>
        {logo && (
          <button
            type="button"
            disabled={loading}
            aria-label="Hapus logo"
            onClick={() => setLogo(null)}
          >
            <X />
          </button>
        )}
      </div>
      <small className={error ? "field-error" : ""}>
        {error || "PNG, JPG, WebP · maks. 2 MB"}
      </small>
      <TextInput
        name="name"
        label="Nama dompet"
        leftSection={<Wallet />}
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
        placeholder="Misalnya, BCA harian"
        maxLength={70}
        required
      />
    </>
  );
}
export function Credits() {
  return (
    <p className="credits">
      Logo ·{" "}
      <a
        href="https://github.com/hafidznoor/idn-finlogos"
        target="_blank"
        rel="noreferrer"
      >
        Hafidz Noor Fauzi
      </a>{" "}
      ·{" "}
      <a
        href="https://creativecommons.org/licenses/by-nc/4.0/"
        target="_blank"
        rel="noreferrer"
      >
        CC BY-NC 4.0
      </a>
    </p>
  );
}
export const builtins = {
  out: [
    "Makan",
    "Belanja",
    "Transportasi",
    "Sekolah",
    "Tagihan",
    "Pulsa",
    "Zakat",
    "Sedekah",
    "Pengajian",
    "Arisan",
    "Uang jajan",
    "Mudik",
    "Hajatan",
    "Kondangan",
    "E-toll",
    "Kurban",
    "Bon warung",
    "Iuran RT",
    "PayLater",
    "Kas RT",
    "Token listrik",
    "Kebutuhan anak",
    "Cicilan",
    "Ibadah",
    "Kesehatan",
    "Internet",
    "Asuransi",
    "Biaya admin",
    "Lainnya",
  ],
  in: ["Gaji", "THR", "Cashback", "Usaha", "Freelance", "Lainnya"],
};
export function Flow({
  value,
  change,
}: {
  value: string;
  change: (s: string) => void;
}) {
  return (
    <SegmentedControl
      fullWidth
      name="flow"
      value={value}
      onChange={change}
      data={[
        {
          value: "out",
          label: (
            <span>
              <ArrowUpRight />
              Pengeluaran
            </span>
          ),
        },
        {
          value: "in",
          label: (
            <span>
              <ArrowDownLeft />
              Pemasukan
            </span>
          ),
        },
      ]}
    />
  );
}
export function Category({
  flow,
  categories,
  create,
}: {
  flow: string;
  categories: { flow: string; name: string }[];
  create: (name: string) => Promise<void>;
}) {
  const [value, select] = useState<string | null>(null),
    [dialog, show] = useState(false),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  const list = Array.from(
    new Set([
      ...builtins[flow === "out" ? "out" : "in"],
      ...categories.filter((c) => c.flow === flow).map((c) => c.name),
    ]),
  );
  async function save() {
    const next = name.trim().replace(/\s+/g, " ");
    if (!next || saving) return;
    if (list.some((s) => s.toLowerCase() === next.toLowerCase())) {
      setError("Nama kategori sudah dipakai.");
      return;
    }
    setSaving(true);
    try {
      await create(next);
      select(next);
      show(false);
      setName("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="category-field">
      <Select
        label="Kategori"
        name="category"
        searchable
        required
        allowDeselect={false}
        value={value || list[0]}
        onChange={select}
        placeholder="Cari kategori"
        nothingFoundMessage="Belum ada. Pilih + Buat kategori."
        leftSection={<Tag />}
        data={list}
      />
      <button
        type="button"
        className="new-cat"
        onClick={() => {
          setError("");
          show(true);
        }}
      >
        <Plus />
        Buat kategori
      </button>
      <Modal
        opened={dialog}
        onClose={() => !saving && show(false)}
        centered
        title={"Kategori " + (flow === "out" ? "pengeluaran" : "pemasukan")}
        closeButtonProps={{ "aria-label": "Tutup" }}
      >
        <TextInput
          label="Nama kategori"
          placeholder={flow === "out" ? "Pengajian" : "Honor mengajar"}
          data-autofocus
          maxLength={70}
          error={error}
          value={name}
          onChange={(e) => {
            setName(e.currentTarget.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              save();
            }
          }}
        />
        <Button
          fullWidth
          type="button"
          disabled={!name.trim()}
          loading={saving}
          onClick={save}
        >
          Simpan kategori
        </Button>
      </Modal>
    </div>
  );
}

export function DeleteWallet({
  name,
  linked,
  remove,
}: {
  name: string;
  linked: boolean;
  remove: () => void;
}) {
  const [opened, toggle] = useState(false);
  const verb = linked ? "Arsipkan" : "Hapus";
  return (
    <>
      <button type="button" className="link" onClick={() => toggle(true)}>
        {verb}
      </button>
      <Modal
        centered
        opened={opened}
        onClose={() => toggle(false)}
        title={verb + " dompet?"}
        closeButtonProps={{ "aria-label": "Tutup" }}
      >
        <p style={{ overflowWrap: "anywhere" }}>
          {name}{" "}
          {linked
            ? "akan disembunyikan dari daftar dompet. Riwayat transaksi tetap ada."
            : "akan dihapus dari daftar dompet."}
        </p>
        <div className="flex">
          <button type="button" className="pill" onClick={() => toggle(false)}>
            Batal
          </button>
          <button
            type="button"
            className="pill"
            style={{ background: "var(--red)" }}
            onClick={() => {
              toggle(false);
              remove();
            }}
          >
            {verb}
          </button>
        </div>
      </Modal>
    </>
  );
}
