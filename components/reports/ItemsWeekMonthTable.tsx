"use client";

import { Fragment, useState } from "react";
import clsx from "clsx";
import type { ItemWeekMonthGroup, ItemWeekMonthRow } from "@/lib/reports";
import type { PeriodRange, WeekMonthPeriods } from "@/lib/performance";
import { FILTER_CHIPS, GROUP_COLOR, type GroupFilter } from "@/components/reports/ItemsSoldTable";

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

type Figures = Omit<ItemWeekMonthRow, "key" | "name">;

function sumRows(rows: ItemWeekMonthRow[]): Figures {
  return rows.reduce(
    (t, r) => ({
      previousWeek: t.previousWeek + r.previousWeek,
      lastWeek: t.lastWeek + r.lastWeek,
      currentWeek: t.currentWeek + r.currentWeek,
      lastMonth: t.lastMonth + r.lastMonth,
      monthToDate: t.monthToDate + r.monthToDate,
    }),
    { previousWeek: 0, lastWeek: 0, currentWeek: 0, lastMonth: 0, monthToDate: 0 }
  );
}

// Same column order as the waiter table on the Performance Tracker.
function FigureCells({
  f,
  strong = false,
  current,
}: {
  f: Figures;
  strong?: boolean;
  // Replaces the current-week figure (one picked day's units).
  current?: number;
}) {
  const num = clsx("px-3 py-2 text-right tabular-nums", strong ? "font-black" : "font-bold");
  const weekDiff = f.lastWeek - f.previousWeek;
  const monthDiff = f.monthToDate - f.lastMonth;
  return (
    <>
      <td className={clsx(num, "text-slate-500")}>{f.previousWeek}</td>
      <td className={clsx(num, "text-slate-700")}>{f.lastWeek}</td>
      <td className={clsx(num, growthClass(weekDiff))}>{formatGrowth(weekDiff)}</td>
      <td className={clsx(num, "text-slate-900")}>{current ?? f.currentWeek}</td>
      <td className="w-4 border-l border-warm-200" aria-hidden />
      <td className={clsx(num, "text-slate-500")}>{f.lastMonth}</td>
      <td className={clsx(num, "text-slate-900")}>{f.monthToDate}</td>
      <td className={clsx(num, growthClass(monthDiff))}>{formatGrowth(monthDiff)}</td>
    </>
  );
}

export function ItemsWeekMonthTable({
  groups,
  periods,
  isToday,
  selectedDay,
}: {
  groups: ItemWeekMonthGroup[];
  periods: WeekMonthPeriods;
  // Whether the "as of" date is today (labels say Current Week / Month to
  // Date) or an earlier date picked on the page.
  isToday: boolean;
  // One past day picked: the current-week column shows just that day's
  // units ("Selected Period"), as on the Performance Tracker.
  selectedDay?: { date: Date; units: Map<string, number> };
}) {
  const [filter, setFilter] = useState<GroupFilter>("All");
  const visibleGroups = filter === "All" ? groups : groups.filter((g) => g.group === filter);

  const now = new Date();
  const isCurrentMonth =
    periods.monthToDate.start.getMonth() === now.getMonth() &&
    periods.monthToDate.start.getFullYear() === now.getFullYear();

  const columns: { label: string; sub: string; muted?: boolean; divider?: boolean }[] = [
    { label: "Previous Week", sub: rangeText(periods.previousWeek), muted: true },
    { label: "Last Week", sub: rangeText(periods.lastWeek) },
    { label: "Week Difference", sub: "last vs previous week" },
    selectedDay
      ? {
          label: "Selected Period",
          sub: `${ordinal(selectedDay.date.getDate())} ${monthShort(selectedDay.date)}`,
        }
      : {
          label: isToday ? "Current Week" : "Selected Week",
          sub: `${rangeText(periods.currentWeek)} (${periods.currentWeek.days}d)`,
        },
    { label: "Last Month", sub: rangeText(periods.lastMonth), muted: true, divider: true },
    {
      label: isCurrentMonth
        ? "Month to Date"
        : periods.monthToDate.start.toLocaleDateString("en-KE", { month: "long" }),
      sub: rangeText(periods.monthToDate),
    },
    { label: "Month Difference", sub: "vs same days last month" },
  ];

  const dayUnits = (rows: ItemWeekMonthRow[]) =>
    selectedDay ? rows.reduce((t, r) => t + (selectedDay.units.get(r.key) ?? 0), 0) : undefined;

  return (
    <div className="rounded-xl border border-warm-200 bg-white p-5 space-y-4">
      <div className="flex gap-2 overflow-x-auto">
        {FILTER_CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            className={clsx(
              "shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition-colors",
              filter === c
                ? "bg-accent-600 text-white"
                : "bg-warm-50 text-slate-600 border border-warm-200 hover:border-accent-300"
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {visibleGroups.length === 0 ? (
        <p className="text-sm font-semibold text-slate-400 py-6 text-center">
          Nothing sold in this category in these weeks or months.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-warm-200">
          <table className="w-full text-sm min-w-[900px]">
            <thead className="bg-warm-50 text-slate-500 text-xs font-extrabold">
              <tr>
                <th className="text-left px-4 py-3 align-top">Item</th>
                {columns.map((c) => (
                  <Fragment key={c.label}>
                    {c.divider && <th className="w-4 border-l border-warm-200" aria-hidden />}
                    <th
                      className={clsx(
                        "text-right px-3 py-3 whitespace-nowrap align-top",
                        c.muted && "text-slate-400"
                      )}
                    >
                      {c.label}
                      <div className="font-bold text-slate-400">{c.sub}</div>
                    </th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleGroups.map((g) => (
                <Fragment key={g.group}>
                  <tr className="border-t border-warm-200 bg-warm-50/60">
                    <td className="px-4 py-2">
                      <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                        <span className={clsx("h-2.5 w-2.5 rounded-full", GROUP_COLOR[g.group])} />
                        {g.group}
                      </span>
                    </td>
                    <td colSpan={4} />
                    <td className="w-4 border-l border-warm-200" aria-hidden />
                    <td colSpan={3} />
                  </tr>
                  {g.rows.map((row) => (
                    <tr key={row.key} className="border-t border-warm-100">
                      <td className="px-4 py-2 font-bold text-slate-700">{row.name}</td>
                      <FigureCells f={row} current={dayUnits([row])} />
                    </tr>
                  ))}
                  {/* Category total at the bottom of its items (skipped when
                      only one category is showing — the Total row covers it). */}
                  {visibleGroups.length > 1 && (
                    <tr className="border-t border-warm-200 bg-warm-50/60">
                      <td className="px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                        {g.group} total
                      </td>
                      <FigureCells f={sumRows(g.rows)} strong current={dayUnits(g.rows)} />
                    </tr>
                  )}
                </Fragment>
              ))}
              <tr className="border-t-2 border-warm-200 bg-warm-50">
                <td className="px-4 py-3 font-black text-slate-900">Total</td>
                <FigureCells
                  f={sumRows(visibleGroups.flatMap((g) => g.rows))}
                  strong
                  current={dayUnits(visibleGroups.flatMap((g) => g.rows))}
                />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
