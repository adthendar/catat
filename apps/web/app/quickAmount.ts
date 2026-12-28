// Only combine explicitly priced items. Bare counts may be quantities.
export function quickAmount(text: string) {
  const tokens = Array.from(
    text
      .toLowerCase()
      .matchAll(
        /\b(rp\s*)?(\d+(?:\.\d{3})*(?:,\d+)?)\s*(ribu|rb|k|jt|juta)?\b/g,
      ),
  );
  const priced = tokens.filter((t) => t[1] || t[3]);
  const values = priced.length ? priced : tokens.length === 1 ? tokens : [];
  if (
    values.length > 1 &&
    /\b(?:total|sisa|saldo|kembali|diskon|potongan|admin|bonus|gaji|masuk)\b|[+*/−\-]/i.test(
      text,
    )
  )
    return 0;
  if (
    values.length === 1 &&
    tokens.length > 1 &&
    tokens.some((t) => !t[1] && !t[3] && t[2].length >= 3)
  )
    return 0;
  let sum = 0;
  for (const [, , raw, unit] of values) {
    const scale = unit === "jt" || unit === "juta" ? 6 : unit ? 3 : 0;
    const [n, f = ""] = raw.replaceAll(".", "").split(",");
    if (f.slice(scale).replaceAll("0", "")) return 0;
    sum += Number(n + f.slice(0, scale).padEnd(scale, "0"));
  }
  return sum > 0 && sum <= 999999999999 ? sum : 0;
}
