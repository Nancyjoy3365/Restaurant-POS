"use client";

import clsx from "clsx";
import { TrendingUp } from "lucide-react";
import type { Ticket } from "@/lib/types";
import { monthWeekReport, type MonthWeekRow, type PeriodRange } from "@/lib/performance";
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

// Weeks first (with the week-on-week difference), then months.
function FigureCells({ f, bold = false }: { f: Figures; bold?: boolean }) {
  const num = clsx("px-3 py-3 text-right tabular-nums", bold ? "font-black" : "font-bold");
  return (
    <>
      <td className={clsx(num, "text-slate-500")}>{f.previousWeek}</td>
      <td className={clsx(num, "text-slate-700")}>{f.lastWeek}</td>
      <td className={clsx(num, "text-slate-900")}>{f.currentWeek}</td>
      <td className={clsx(num, growthClass(f.wowGrowth))}>{formatGrowth(f.wowGrowth)}</td>
      <td className="w-4 border-l border-warm-200" aria-hidden />
      <td className={clsx(num, "text-slate-500")}>{f.lastMonth}</td>
      <td className={clsx(num, "text-slate-900")}>{f.monthToDate}</td>
      <td className={clsx(num, growthClass(f.momGrowth))}>{formatGrowth(f.momGrowth)}</td>
    </>
  );
}

// Every column is measured back from the end of the Performance Tracker's
// selected date range (capped at today): pick 1st–31st Oct and "Month" is
// October, "Last Month" is September, and the weeks are October's last three.
export default function WeekOnWeekReport({
  tickets,
  waiters,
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
  // Ranked by orders this week, then month to date.
  const rows = [...report.rows].sort(
    (a, b) =>
      b.currentWeek - a.currentWeek ||
      b.monthToDate - a.monthToDate ||
      a.name.localeCompare(b.name)
  );
  const monthName = (d: Date) => d.toLocaleDateString("en-KE", { month: "long" });
  const weekColumns: { label: string; sub?: string; muted?: boolean }[] = [
    { label: "Previous Week", sub: rangeText(report.previousWeek), muted: true },
    { label: "Last Week", sub: rangeText(report.lastWeek) },
    {
      label: isToday ? "Current Week" : "Selected Week",
      sub: `${rangeText(report.currentWeek)} (${report.currentWeek.days}d)`,
    },
    { label: "Week Difference", sub: "vs last week" },
  ];
  const monthColumns: { label: string; sub?: string; muted?: boolean }[] = [
    { label: "Last Month", sub: monthName(report.lastMonth.start), muted: true },
    {
      // Only the month still in progress is "to date"; a past month is whole.
      label:
        report.monthToDate.start.getMonth() === now.getMonth() &&
        report.monthToDate.start.getFullYear() === now.getFullYear()
          ? "Month to Date"
          : monthName(report.monthToDate.start),
      sub: rangeText(report.monthToDate),
    },
    { label: "Month Difference", sub: "vs last month" },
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
          <TrendingUp size={18} className="text-accent-600" /> Weekly &amp; Monthly Orders
        </h2>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">
          Orders completed · weeks run Sunday to Saturday ·
          ranked by orders in the {isToday ? "current" : "selected"} week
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
                      i === 0 && r.currentWeek > 0 && "bg-accent-50/60"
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
                    <FigureCells f={r} />
                  </tr>
                ))}
                <tr className="border-t-2 border-warm-200 bg-warm-50">
                  <td className="px-4 py-3" />
                  <td className="px-2 py-3 font-black text-slate-900">Total</td>
                  <FigureCells f={totals} bold />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
