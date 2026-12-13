import { requireStaff } from "@/lib/auth";
import { EXPENSE_CATEGORIES, pkr } from "@/lib/config";
import { monthKey, prettyDate, todayKarachi } from "@/lib/dates";
import { profitLoss, profitLossSeries } from "@/lib/data";
import type { Expense } from "@/lib/types";
import { createExpense, deleteExpense } from "../actions";

export default async function Expenses({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { db } = await requireStaff("admin"); // reception blocked here AND by RLS
  const { month } = await searchParams;
  const key = /^\d{4}-\d{2}$/.test(month || "") ? month! : monthKey(todayKarachi());
  const [pl, series, { data }] = await Promise.all([
    profitLoss(db, key), profitLossSeries(db, 6),
    db.from("expenses").select("*").order("expense_date", { ascending: false }).limit(200),
  ]);
  const expenses = (data || []) as Expense[];
  const max = Math.max(1, ...series.map((s) => Math.max(s.revenue, s.expenses)));

  return (
    <>
      <h1 style={{ fontSize: 32 }}>Expenses &amp; profit/loss</h1>
      <form className="row" style={{ margin: "12px 0" }}>
        <input type="month" name="month" defaultValue={key} style={{ maxWidth: 200 }} />
        <button className="btn ghost">View month</button>
        <a className="btn ghost" href="/api/export/expenses">Expenses CSV</a>
        <a className="btn ghost" href="/api/export/payments">Payments CSV</a>
      </form>

      <section className="grid g3">
        <div className="card"><p className="muted small">Revenue · {key}</p><p className="stat">{pkr(pl.revenue)}</p>
          <p className="muted small">{pl.paymentCount} payments · {Object.entries(pl.byMethod).map(([k, v]) => `${k} ${pkr(v)}`).join(" · ") || "none yet"}</p></div>
        <div className="card"><p className="muted small">Expenses · {key}</p><p className="stat">{pkr(pl.expenses)}</p>
          <p className="muted small">Rent {pkr(pl.byCategory.rent || 0)} · Salaries {pkr(pl.byCategory.salaries || 0)} · Electricity {pkr(pl.byCategory.electricity || 0)} · Other {pkr(pl.byCategory.other || 0)}</p></div>
        <div className="card"><p className="muted small">{pl.profit >= 0 ? "Profit" : "Loss"} · {key}</p>
          <p className="stat" style={{ color: pl.profit >= 0 ? "var(--ok)" : "var(--bad)" }}>{pkr(Math.abs(pl.profit))}</p>
          <p className="muted small">Cash basis: fees received minus expenses dated in the month.</p></div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <h3>Last 6 months</h3>
        <table><thead><tr><th>Month</th><th>Revenue</th><th style={{ width: "28%" }}></th><th>Expenses</th><th>Profit/loss</th></tr></thead>
          <tbody>{series.map((s) => (
            <tr key={s.key}><td><strong>{s.key}</strong></td><td>{pkr(s.revenue)}</td>
              <td><div className="bar"><i style={{ width: `${(s.revenue / max) * 100}%` }} /></div>
                  <div className="bar" style={{ marginTop: 4 }}><i style={{ width: `${(s.expenses / max) * 100}%`, background: "var(--steel)" }} /></div></td>
              <td>{pkr(s.expenses)}</td>
              <td style={{ color: s.profit >= 0 ? "var(--ok)" : "var(--bad)", fontWeight: 750 }}>{s.profit < 0 ? "−" : ""}{pkr(Math.abs(s.profit))}</td></tr>
          ))}</tbody></table>
        <p className="muted small">Orange = revenue, steel = expenses. A 6-month fee paid today counts in today&apos;s month — that is cash flow, not accounting accrual.</p>
      </section>

      <section className="grid g2" style={{ marginTop: 18, alignItems: "start" }}>
        <form action={createExpense} className="card">
          <h3>Add an expense</h3>
          <label>Category</label>
          <select name="category">{EXPENSE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
          <label>Amount (PKR)</label><input name="amount_pkr" type="number" min="1" required />
          <label>Date</label><input name="expense_date" type="date" defaultValue={todayKarachi()} required />
          <label>Note</label><input name="note" placeholder="e.g. August rent, LESCO bill, trainer salaries" />
          <button className="btn" style={{ marginTop: 16 }}>Add expense</button>
        </form>
        <div className="card">
          <h3>Recent expenses</h3>
          {expenses.length === 0 ? <p className="muted">None entered yet — profit/loss is only as honest as these entries.</p> : (
            <table><thead><tr><th>Date</th><th>Category</th><th>Amount</th><th></th></tr></thead>
              <tbody>{expenses.slice(0, 30).map((e) => (
                <tr key={e.id}><td>{prettyDate(e.expense_date)}</td>
                  <td>{e.category}{e.note ? <><br /><span className="muted small">{e.note}</span></> : null}</td>
                  <td><strong>{pkr(e.amount_pkr)}</strong></td>
                  <td><form action={deleteExpense.bind(null, e.id)}><button className="btn danger">Delete</button></form></td></tr>
              ))}</tbody></table>
          )}
        </div>
      </section>
    </>
  );
}
