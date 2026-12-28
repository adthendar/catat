import type { Ledger } from "./ledger";
const stamp = (d: Date) => d.toISOString().slice(0, 10);
const days = (a: string, b: string) =>
  (Date.parse(b) - Date.parse(a)) / 86400000;
function payday(s: string, n: number, offset = 0) {
  const d = new Date(s);
  d.setUTCMonth(d.getUTCMonth() + offset + 1, 0);
  d.setUTCDate(Math.min(n, d.getUTCDate()));
  return stamp(d);
}
function period(s: string, day: number, interval: string) {
  if (interval === "day") return s;
  if (interval === "week") {
    const d = new Date(s);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return stamp(d);
  }
  return payday(s, day, payday(s, day) > s ? -1 : 0);
}
function next(s: string, anchor: string, repeat: string) {
  if (repeat === "month" || repeat === "year")
    return payday(s, Number(anchor.slice(-2)), repeat === "year" ? 12 : 1);
  const d = new Date(s);
  d.setUTCDate(d.getUTCDate() + (repeat === "day" ? 1 : 7));
  return stamp(d);
}
export function forecast(s: Ledger, today: string) {
  const { payday: day, floor } = s.settings;
  const start = period(today, day, "month"),
    until = payday(start, day, 1),
    remaining = days(today, until);
  const free = s.wallets
    .filter((w) => !w.archived)
    .reduce((n, w) => n + w.balance - w.reserved, 0);
  let bills = 0;
  for (const a of s.schedules) {
    if (a.closed || a.flow === "in") continue;
    let due = a.due;
    while (due < until) {
      bills += a.amount - (due === a.due ? a.paid : 0);
      if (a.repeat === "once") break;
      due = next(due, a.anchor, a.repeat);
    }
  }
  const loans = s.debts
    .filter((d) => d.kind === "Utang" && d.due < until)
    .reduce((n, d) => n + d.left, 0);
  const safe = free - bills - floor - loans;
  const budgets = s.budgets.map((b) => {
    const first = period(today, day, b.interval),
      origin = period(b.start, day, b.interval);
    let spent = 0,
      prior = 0;
    for (const r of s.rows) {
      if (r.amount >= 0 || r.category !== b.category || r.date > today)
        continue;
      if (r.date >= first) spent -= r.amount;
      else if (r.date >= origin) prior -= r.amount;
    }
    const months = (d: string) =>
      Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
    const count =
      b.interval === "month"
        ? months(first) - months(origin)
        : days(origin, first) / (b.interval === "week" ? 7 : 1);
    const carry = b.roll ? Math.max(0, count * b.amount - prior) : 0;
    return { ...b, first, spent, limit: b.amount + carry, carry };
  });
  const flow = Array.from({ length: 6 }, (_, i) => {
    const month = payday(today, 1, i - 5).slice(0, 7),
      rows = s.rows.filter((r) => r.date.startsWith(month));
    return {
      month,
      income: rows.reduce((n, r) => n + Math.max(r.amount, 0), 0),
      expense: rows.reduce((n, r) => n - Math.min(r.amount, 0), 0),
    };
  });
  const current = flow[5],
    elapsed = Number(today.slice(-2));
  const maxDays = days(current.month + "-01", payday(today, 1, 1));
  const admin = s.rows
    .filter(
      (r) =>
        r.date.startsWith(current.month) &&
        (r.to || r.category === "Biaya admin"),
    )
    .reduce((n, r) => n - Math.min(0, r.amount), 0);
  const net =
    s.wallets.reduce((n, w) => n + w.balance, 0) -
    s.plans.filter((p) => p.storage).reduce((n, p) => n + p.held, 0) +
    s.debts.reduce((n, d) => n + (d.kind === "Utang" ? -d.left : d.left), 0);
  return {
    flow,
    admin,
    net,
    projected: Math.round((current.expense * maxDays) / elapsed),
    average: Math.round(current.expense / elapsed),
    today,
    start,
    until,
    remaining,
    bills,
    loans,
    floor,
    free,
    safe,
    daily: Math.floor(Math.max(0, safe) / remaining),
    budgets,
  };
}
