"use client";

import { Fragment, useState } from "react";
import clsx from "clsx";
import type { ItemPeriodGroup, ItemPeriodRow } from "@/lib/reports";
import { FILTER_CHIPS, GROUP_COLOR, type GroupFilter } from "@/components/reports/ItemsSoldTable";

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

type Figures = Pick<ItemPeriodRow, "previous" | "selected">;

function sumRows(rows: ItemPeriodRow[]): Figures {
  return rows.reduce(
    (t, r) => ({ previous: t.previous + r.previous, selected: t.selected + r.selected }),
    { previous: 0, selected: 0 }
  );
}

function FigureCells({ f, strong = false }: { f: Figures; strong?: boolean }) {
  const num = clsx("px-4 py-2 text-right tabular-nums", strong ? "font-black" : "font-bold");
  const diff = f.selected - f.previous;
  return (
    <>
      <td className={clsx(num, "text-slate-500")}>{f.previous}</td>
      <td className={clsx(num, "text-slate-900")}>{f.selected}</td>
      <td className={clsx(num, growthClass(diff))}>{formatGrowth(diff)}</td>
    </>
  );
}

// Custom dates (not This week / This month / Last month, not a single day):
// units sold per item in exactly those dates vs the same number of days
// just before, like the Performance Tracker's "Orders in Selected Dates".
export function ItemsPeriodComparisonTable({
  groups,
  selected,
  previous,
  days,
}: {
  groups: ItemPeriodGroup[];
  selected: { start: Date; end: Date };
  previous: { start: Date; end: Date };
  days: number;
}) {
  const [filter, setFilter] = useState<GroupFilter>("All");
  const visibleGroups = filter === "All" ? groups : groups.filter((g) => g.group === filter);

  const dayLabel = `${days} ${days === 1 ? "day" : "days"}`;
  const columns = [
    {
      label: "Previous Period",
      sub: `${periodText(previous.start, previous.end)} · ${dayLabel}`,
      muted: true,
    },
    { label: "Selected Period", sub: `${periodText(selected.start, selected.end)} · ${dayLabel}` },
    { label: "Difference", sub: "selected vs previous" },
  ];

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
          Nothing sold in this category in these dates.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-warm-200">
          <table className="w-full text-sm">
            <thead className="bg-warm-50 text-slate-500 text-xs font-extrabold">
              <tr>
                <th className="text-left px-4 py-3 align-top">Item</th>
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
              {visibleGroups.map((g) => (
                <Fragment key={g.group}>
                  <tr className="border-t border-warm-200 bg-warm-50/60">
                    <td className="px-4 py-2">
                      <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                        <span className={clsx("h-2.5 w-2.5 rounded-full", GROUP_COLOR[g.group])} />
                        {g.group}
                      </span>
                    </td>
                    <td colSpan={3} />
                  </tr>
                  {g.rows.map((row) => (
                    <tr key={row.key} className="border-t border-warm-100">
                      <td className="px-4 py-2 font-bold text-slate-700">{row.name}</td>
                      <FigureCells f={row} />
                    </tr>
                  ))}
                  {/* Category total at the bottom of its items (skipped when
                      only one category is showing — the Total row covers it). */}
                  {visibleGroups.length > 1 && (
                    <tr className="border-t border-warm-200 bg-warm-50/60">
                      <td className="px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-slate-600">
                        {g.group} total
                      </td>
                      <FigureCells f={sumRows(g.rows)} strong />
                    </tr>
                  )}
                </Fragment>
              ))}
              <tr className="border-t-2 border-warm-200 bg-warm-50">
                <td className="px-4 py-3 font-black text-slate-900">Total</td>
                <FigureCells f={sumRows(visibleGroups.flatMap((g) => g.rows))} strong />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
