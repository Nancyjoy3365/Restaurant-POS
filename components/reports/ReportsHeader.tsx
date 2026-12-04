"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Calendar } from "lucide-react";
import DateRangeFilter from "@/components/performance/DateRangeFilter";

const TABS = [
  { href: "/reports", label: "Summary" },
  { href: "/reports/items", label: "Items by Week & Month" },
];

// Shared header for the Financial Summary pages: title, a tab switcher
// between them, and the date range (both tabs read the same stored range,
// so switching tabs keeps the dates).
export function ReportsHeader({
  from,
  to,
  onChange,
  withPresets = false,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
  // Show the Performance Tracker's date picker, with This week / This
  // month / Last month buttons, instead of the plain two dates.
  withPresets?: boolean;
}) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-10 shrink-0 min-h-16 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-3 border-b border-warm-200 bg-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-xl font-black text-slate-900">Financial Summary</h1>
        <nav className="flex items-center gap-1 rounded-full bg-warm-50 border border-warm-200 p-1">
          {TABS.map((t) => {
            const active = pathname === t.href;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "rounded-full px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors",
                  active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                )}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>
      </div>
      {withPresets ? (
        <DateRangeFilter from={from} to={to} onChange={onChange} />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-full border border-warm-200 bg-white px-3 py-2">
            <Calendar size={14} className="text-accent-600 shrink-0" />
            <input
              type="date"
              value={from}
              onChange={(e) => e.target.value && onChange(e.target.value, to)}
              className="text-xs font-extrabold text-accent-700 outline-none bg-transparent"
            />
          </label>
          <span className="text-xs font-extrabold text-slate-400">to</span>
          <label className="flex items-center gap-2 rounded-full border border-warm-200 bg-white px-3 py-2">
            <Calendar size={14} className="text-accent-600 shrink-0" />
            <input
              type="date"
              value={to}
              onChange={(e) => e.target.value && onChange(from, e.target.value)}
              className="text-xs font-extrabold text-accent-700 outline-none bg-transparent"
            />
          </label>
        </div>
      )}
    </header>
  );
}
