"use client";

import clsx from "clsx";
import { Award, CalendarRange } from "lucide-react";
import type { Ticket } from "@/lib/types";
import { ordersCompletedInRange } from "@/lib/performance";
import { avatarColorFor, initials } from "@/components/tickets/ticketStatus";

const DAY_MS = 86_400_000;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatGrowth(n: number): string {
  return `${n > 0 ? "+" : ""}${n}`;
}

function growthClass(n: number): string {
  return n > 0 ? "text-status-free" : n < 0 ? "text-rose-600" : "text-slate-400";
}

// "14 Sep – 4 Dec", with the year added when the two ends fall in different years.
function periodText(start: Date, end: Date): string {
  const sameYear = start.getFullYear() === end.getFullYear();
  const s = start.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  const e = end.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
  return start.toDateString() === end.toDateString() ? e : `${s} – ${e}`;
}

// Used when the Performance Tracker has custom dates picked (not This week /
// This month / Last month): compares exactly those dates with the same
// number of days immediately before them, any length — no 7-day weeks.
export default function PeriodComparisonReport({
  tickets,
  waiters,
  rangeStart,
  rangeEnd,
}: {
  tickets: Ticket[];
  waiters: { id: string; name: string }[];
  rangeStart: Date;
  rangeEnd: Date;
}) {
  const start = startOfDay(rangeStart);
  const days = Math.round((startOfDay(rangeEnd).getTime() - start.getTime()) / DAY_MS) + 1;
  const prevStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - days);
  const prevEnd = new Date(start.getTime() - 1);

  const rows = waiters
    .map((w) => {
      const selected = ordersCompletedInRange(tickets, w.id, rangeStart, rangeEnd);
      const previous = ordersCompletedInRange(tickets, w.id, prevStart, prevEnd);
      return { waiterId: w.id, name: w.name, previous, selected, diff: selected - previous };
    })
    .sort((a, b) => b.selected - a.selected || a.name.localeCompare(b.name));

  const totals = rows.reduce(
    (t, r) => ({ previous: t.previous + r.previous, selected: t.selected + r.selected }),
    { previous: 0, selected: 0 }
  );

  const mostImproved = rows
    .filter((r) => r.diff > 0)
    .sort((a, b) => b.diff - a.diff || b.selected - a.selected)
    .slice(0, 3);

  const dayLabel = `${days} ${days === 1 ? "day" : "days"}`;
  const columns = [
    { label: "Previous Period", sub: `${periodText(prevStart, prevEnd)} · ${dayLabel}`, muted: true },
    { label: "Selected Period", sub: `${periodText(rangeStart, rangeEnd)} · ${dayLabel}` },
    { label: "Difference", sub: "selected vs previous" },
  ];

  return (
    <section className="space-y-4 pt-2">
      <div>
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
          <Award size={18} className="text-accent-600" /> Most Improved
        </h2>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">
          Selected dates compared with the same number of days just before · top three by gain in orders
        </p>
      </div>

      {mostImproved.length === 0 && rows.length > 0 && (
        <div className="rounded-2xl border border-warm-200 bg-white px-4 py-3 text-sm font-bold text-slate-500">
          No waiter completed more orders in the selected dates than in the same number of days
          before, so there&apos;s no most improved for this period.
        </div>
      )}

      {mostImproved.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {mostImproved.map((r, i) => (
            <div
              key={r.waiterId}
              className={clsx(
                "rounded-2xl border px-4 py-3 flex items-center gap-3",
                i === 0 ? "border-amber-300 bg-amber-50" : "border-warm-200 bg-white"
              )}
            >
              <span
                className={clsx(
                  "h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-white font-black text-xs",
                  avatarColorFor(r.waiterId)
                )}
              >
                {initials(r.name)}
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                  {i === 0 ? "Most improved" : `#${i + 1} most improved`}
                </div>
                <div className="font-extrabold text-slate-900 truncate">{r.name}</div>
                <div className="text-xs font-bold text-status-free">
                  {formatGrowth(r.diff)} {r.diff === 1 ? "order" : "orders"} ·{" "}
                  <span className="text-slate-500">
                    {r.previous} → {r.selected}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pt-4">
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
          <CalendarRange size={18} className="text-accent-600" /> Orders in Selected Dates
        </h2>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">
          Orders completed · compared with the same number of days just before · ranked by
          orders in the selected dates · pick This week, This month or Last month for the weekly
          &amp; monthly view
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="text-slate-400 font-semibold text-center py-8">No waiters on file yet.</p>
      ) : (
        <div className="rounded-2xl border border-warm-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-warm-50 text-slate-500 text-xs font-extrabold">
                <tr>
                  <th className="text-left px-4 py-3 w-10 align-top">#</th>
                  <th className="text-left px-2 py-3 align-top">Waiter</th>
                  {columns.map((c) => (
                    <th
                      key={c.label}
                      className={clsx(
                        "text-right px-4 py-3 whitespace-nowrap align-top",
                        c.muted && "text-slate-400"
                      )}
                    >
                      {c.label}
                      <div className="font-bold text-slate-400">{c.sub}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr
                    key={r.waiterId}
                    className={clsx(
                      "border-t border-warm-100",
                      i === 0 && r.selected > 0 && "bg-accent-50/60"
                    )}
                  >
                    <td className="px-4 py-3 text-slate-400 font-bold">{i + 1}</td>
                    <td className="px-2 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={clsx(
                            "h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-white font-black text-[10px]",
                            avatarColorFor(r.waiterId)
                          )}
                        >
                          {initials(r.name)}
                        </span>
                        <span className="font-extrabold text-slate-900 whitespace-nowrap">
                          {r.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold text-slate-500">
                      {r.previous}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-black text-slate-900">
                      {r.selected}
                    </td>
                    <td
                      className={clsx(
                        "px-4 py-3 text-right tabular-nums font-bold",
                        growthClass(r.diff)
                      )}
                    >
                      {formatGrowth(r.diff)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 border-warm-200 bg-warm-50">
                  <td className="px-4 py-3" />
                  <td className="px-2 py-3 font-black text-slate-900">Total</td>
                  <td className="px-4 py-3 text-right tabular-nums font-black text-slate-500">
                    {totals.previous}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-black text-slate-900">
                    {totals.selected}
                  </td>
                  <td
                    className={clsx(
                      "px-4 py-3 text-right tabular-nums font-black",
                      growthClass(totals.selected - totals.previous)
                    )}
                  >
                    {formatGrowth(totals.selected - totals.previous)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
