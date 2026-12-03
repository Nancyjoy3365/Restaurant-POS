"use client";

import clsx from "clsx";
import { TrendingUp } from "lucide-react";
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

type Figures = Omit<MonthWeekRow, "waiterId" | "name">;

// Weeks first, then months — order counts only, no growth figures.
function FigureCells({ f, bold = false }: { f: Figures; bold?: boolean }) {
  const num = clsx("px-3 py-3 text-right tabular-nums", bold ? "font-black" : "font-bold");
  return (
    <>
      <td className={clsx(num, "text-slate-500")}>{f.previousWeek}</td>
      <td className={clsx(num, "text-slate-700")}>{f.lastWeek}</td>
      <td className={clsx(num, "text-slate-900")}>{f.currentWeek}</td>
      <td className="w-4 border-l border-warm-200" aria-hidden />
      <td className={clsx(num, "text-slate-500")}>{f.lastMonth}</td>
      <td className={clsx(num, "text-slate-900")}>{f.monthToDate}</td>
    </>
  );
}

// The month/week columns are always measured from today and define their own
// fixed periods. The "Selected Dates" column is the exception: it counts
// orders across whatever range the Performance Tracker's date filter is set
// to, whether that's one day, a few days, a week or several months.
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
  const report = monthWeekReport(tickets, waiters, new Date());
  const { totals } = report;
  // Ranked by orders this week, then month to date.
  const rows = [...report.rows].sort(
    (a, b) =>
      b.currentWeek - a.currentWeek ||
      b.monthToDate - a.monthToDate ||
      a.name.localeCompare(b.name)
  );
  const selectedById = new Map(
    waiters.map((w) => [w.id, ordersCompletedInRange(tickets, w.id, rangeStart, rangeEnd)])
  );
  const selectedTotal = [...selectedById.values()].reduce((s, n) => s + n, 0);
  const selectedSub =
    rangeStart.toDateString() === rangeEnd.toDateString()
      ? `${ordinal(rangeStart.getDate())} ${monthShort(rangeStart)}`
      : rangeText({ start: rangeStart, end: rangeEnd, days: 0 });
  const selectedCell = "px-3 py-3 text-right tabular-nums bg-accent-50/40 border-r border-warm-200";
  const weekColumns: { label: string; sub?: string; muted?: boolean }[] = [
    { label: "Previous Week", sub: rangeText(report.previousWeek), muted: true },
    { label: "Last Week", sub: rangeText(report.lastWeek) },
    {
      label: "Current Week",
      sub: `${rangeText(report.currentWeek)} (${report.currentWeek.days}d)`,
    },
  ];
  const monthColumns: { label: string; sub?: string; muted?: boolean }[] = [
    { label: "Last Month", sub: report.lastMonth.start.toLocaleDateString("en-KE", { month: "long" }), muted: true },
    { label: "Month to Date", sub: rangeText(report.monthToDate) },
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
          Orders completed · weeks run 1st–7th, 8th–14th, 15th–21st and 22nd–month end ·
          ranked by orders this week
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
                  <th className="text-right px-3 py-3 whitespace-nowrap align-top text-slate-900 bg-accent-50/40 border-r border-warm-200">
                    Selected Dates
                    <div className="normal-case font-bold tracking-normal text-slate-400 min-h-4">
                      {selectedSub}
                    </div>
                  </th>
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
                    <td className={clsx(selectedCell, "font-black text-slate-900")}>
                      {selectedById.get(r.waiterId) ?? 0}
                    </td>
                    <FigureCells f={r} />
                  </tr>
                ))}
                <tr className="border-t-2 border-warm-200 bg-warm-50">
                  <td className="px-4 py-3" />
                  <td className="px-2 py-3 font-black text-slate-900">Total</td>
                  <td className={clsx(selectedCell, "font-black text-slate-900")}>
                    {selectedTotal}
                  </td>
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
