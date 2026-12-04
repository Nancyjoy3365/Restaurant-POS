"use client";

import clsx from "clsx";
import { Award, Medal, TrendingUp } from "lucide-react";
import type { Ticket } from "@/lib/types";
import {
  monthWeekReport,
  ordersCompletedInRange,
  type MonthWeekRow,
  type PeriodRange,
} from "@/lib/performance";
import { avatarColorFor, initials } from "@/components/tickets/ticketStatus";

function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

function monthShort(d: Date): string {
  return d.toLocaleDateString("en-KE", { month: "short" });
}

// "1st – 11th Nov", or "22nd Oct – 4th Nov" when the range crosses months.
function rangeText(r: PeriodRange): string {
  const sameMonth =
    r.start.getMonth() === r.end.getMonth() && r.start.getFullYear() === r.end.getFullYear();
  return sameMonth
    ? `${ordinal(r.start.getDate())} – ${ordinal(r.end.getDate())} ${monthShort(r.end)}`
    : `${ordinal(r.start.getDate())} ${monthShort(r.start)} – ${ordinal(r.end.getDate())} ${monthShort(r.end)}`;
}

function formatGrowth(n: number): string {
  return `${n > 0 ? "+" : ""}${n}`;
}

function growthClass(n: number): string {
  return n > 0 ? "text-status-free" : n < 0 ? "text-rose-600" : "text-slate-400";
}

type Figures = Omit<MonthWeekRow, "waiterId" | "name">;

// Previous week → last week → their difference, then the current week;
// then last month → this month (same days) → their difference.
function FigureCells({
  f,
  bold = false,
  current,
}: {
  f: Figures;
  bold?: boolean;
  // Replaces the current-week figure (e.g. one picked day's orders).
  current?: number;
}) {
  const num = clsx("px-3 py-3 text-right tabular-nums", bold ? "font-black" : "font-bold");
  return (
    <>
      <td className={clsx(num, "text-slate-500")}>{f.previousWeek}</td>
      <td className={clsx(num, "text-slate-700")}>{f.lastWeek}</td>
      <td className={clsx(num, growthClass(f.wowGrowth))}>{formatGrowth(f.wowGrowth)}</td>
      <td className={clsx(num, "text-slate-900")}>{current ?? f.currentWeek}</td>
      <td className="w-4 border-l border-warm-200" aria-hidden />
      <td className={clsx(num, "text-slate-500")}>{f.lastMonth}</td>
      <td className={clsx(num, "text-slate-900")}>{f.monthToDate}</td>
      <td className={clsx(num, growthClass(f.momGrowth))}>{formatGrowth(f.momGrowth)}</td>
    </>
  );
}

// The week and month columns are measured back from the end of the
// Performance Tracker's selected date range (capped at today). The rank order
// follows orders completed within the selected range itself.
export default function WeekOnWeekReport({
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
  const now = new Date();
  // A range ending in the future (e.g. "this month") stops at today so the
  // current week/month aren't padded with days that haven't happened yet.
  const asOf = rangeEnd > now ? now : rangeEnd;
  const isToday = asOf.toDateString() === now.toDateString();
  const report = monthWeekReport(tickets, waiters, asOf);
  const { totals } = report;

  // Ranked by orders in the selected date range, the same order as the
  // waiter cards above.
  const rangeOrders = new Map(
    waiters.map((w) => [w.id, ordersCompletedInRange(tickets, w.id, rangeStart, rangeEnd)])
  );
  const ordersOf = (id: string) => rangeOrders.get(id) ?? 0;

  // One past day picked: that column shows just that day ("Selected
  // Period"), not the week counted up to it.
  const singleDayPick = !isToday && rangeStart.toDateString() === rangeEnd.toDateString();
  const selectedTotal = waiters.reduce((s, w) => s + ordersOf(w.id), 0);
  const rows = [...report.rows].sort(
    (a, b) =>
      ordersOf(b.waiterId) - ordersOf(a.waiterId) ||
      b.currentWeek - a.currentWeek ||
      a.name.localeCompare(b.name)
  );

  // Top three by gain from the previous week to last week (two full weeks).
  const mostImproved = [...report.rows]
    .filter((r) => r.wowGrowth > 0)
    .sort((a, b) => b.wowGrowth - a.wowGrowth || b.lastWeek - a.lastWeek)
    .slice(0, 3);

  const monthName = (d: Date) => d.toLocaleDateString("en-KE", { month: "long" });
  const isCurrentMonth =
    report.monthToDate.start.getMonth() === now.getMonth() &&
    report.monthToDate.start.getFullYear() === now.getFullYear();

  const weekColumns: { label: string; sub?: string; muted?: boolean }[] = [
    { label: "Previous Week", sub: rangeText(report.previousWeek), muted: true },
    { label: "Last Week", sub: rangeText(report.lastWeek) },
    { label: "Week Difference", sub: "last vs previous week" },
    singleDayPick
      ? { label: "Selected Period", sub: `${ordinal(rangeStart.getDate())} ${monthShort(rangeStart)}` }
      : {
          label: isToday ? "Current Week" : "Selected Week",
          sub: `${rangeText(report.currentWeek)} (${report.currentWeek.days}d)`,
        },
  ];
  const monthColumns: { label: string; sub?: string; muted?: boolean }[] = [
    { label: "Last Month", sub: rangeText(report.lastMonth), muted: true },
    {
      // Only the month still in progress is "to date"; a past month is whole.
      label: isCurrentMonth ? "Month to Date" : monthName(report.monthToDate.start),
      sub: rangeText(report.monthToDate),
    },
    { label: "Month Difference", sub: "vs same days last month" },
  ];

  const headCell = (c: { label: string; sub?: string; muted?: boolean }) => (
    <th
      key={c.label}
      className={clsx(
        "text-right px-3 py-3 whitespace-nowrap align-top",
        c.muted && "text-slate-400"
      )}
    >
      {c.label}
      <div className="normal-case font-bold tracking-normal text-slate-400 min-h-4">
        {c.sub ?? ""}
      </div>
    </th>
  );

  return (
    <section className="space-y-4 pt-2">
      <div>
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
          <Award size={18} className="text-accent-600" /> Most Improved
        </h2>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">
          Last week compared with the week before · top three by gain in orders
        </p>
      </div>

      {mostImproved.length === 0 && rows.length > 0 && (
        <div className="rounded-2xl border border-warm-200 bg-white px-4 py-3 text-sm font-bold text-slate-500">
          No waiter completed more orders last week than the week before, so there&apos;s no
          most improved for this period.
        </div>
      )}

      {mostImproved.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {mostImproved.map((r, i) => (
            <div
              key={r.waiterId}
              className={clsx(
                "rounded-2xl border overflow-hidden flex flex-col",
                i === 0
                  ? "border-amber-300 bg-amber-50 ring-2 ring-amber-100"
                  : "border-warm-200 bg-white"
              )}
            >
              {/* Gold strip for the top spot; plain strips for the rest. */}
              <div
                className={clsx(
                  "flex items-center gap-1.5 px-4 py-1.5 text-xs font-black uppercase tracking-wide",
                  i === 0
                    ? "bg-amber-400 text-white"
                    : "bg-warm-50 text-slate-500 border-b border-warm-200"
                )}
              >
                <Medal size={14} />
                {i === 0 ? "Most Improved of the Week" : `#${i + 1} Most Improved`}
              </div>
              <div className="flex-1 flex items-end">
                <div className="w-full px-4 py-3 flex items-center gap-3">
                  <span
                    className={clsx(
                      "h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-white font-black text-xs",
                      avatarColorFor(r.waiterId)
                    )}
                  >
                    {initials(r.name)}
                  </span>
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-900 truncate">{r.name}</div>
                    <div className="text-xs font-bold text-status-free">
                      {formatGrowth(r.wowGrowth)} {r.wowGrowth === 1 ? "order" : "orders"} ·{" "}
                      <span className="text-slate-500">
                        {r.previousWeek} → {r.lastWeek}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pt-4">
        <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
          <TrendingUp size={18} className="text-accent-600" /> Weekly &amp; Monthly Orders
        </h2>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">
          Orders completed · weeks run Sunday to Saturday · ranked by orders in the selected
          dates
          {!isToday && (
            <> · as of {asOf.toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}</>
          )}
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
                  {weekColumns.map(headCell)}
                  <th className="w-4 border-l border-warm-200" aria-hidden />
                  {monthColumns.map(headCell)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr
                    key={r.waiterId}
                    className={clsx(
                      "border-t border-warm-100",
                      i === 0 && ordersOf(r.waiterId) > 0 && "bg-accent-50/60"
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
                    <FigureCells f={r} current={singleDayPick ? ordersOf(r.waiterId) : undefined} />
                  </tr>
                ))}
                <tr className="border-t-2 border-warm-200 bg-warm-50">
                  <td className="px-4 py-3" />
                  <td className="px-2 py-3 font-black text-slate-900">Total</td>
                  <FigureCells f={totals} bold current={singleDayPick ? selectedTotal : undefined} />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
