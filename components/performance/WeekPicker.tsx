"use client";

import clsx from "clsx";
import { Calendar } from "lucide-react";
import { calendarWeek } from "@/lib/performance";
import { toDateInputValue } from "@/components/performance/DateRangeFilter";

// One date picker: whatever day is picked, the page shows the week it falls
// in (Sunday to Saturday) and the week before it.
export default function WeekPicker({
  date,
  onChange,
}: {
  date: string;
  onChange: (date: string) => void;
}) {
  const today = new Date();
  const todayStr = toDateInputValue(today);
  const thisWeekStart = calendarWeek(today).start;
  const lastWeekDate = new Date(
    thisWeekStart.getFullYear(),
    thisWeekStart.getMonth(),
    thisWeekStart.getDate() - 1
  );
  const lastWeekStr = toDateInputValue(lastWeekDate);

  const picked = new Date(`${date}T00:00:00`);
  const pickedWeekStart = calendarWeek(picked).start.getTime();
  const presets = [
    { label: "This week", value: todayStr, active: pickedWeekStart === thisWeekStart.getTime() },
    {
      label: "Last week",
      value: lastWeekStr,
      active: pickedWeekStart === calendarWeek(lastWeekDate).start.getTime(),
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-full bg-warm-50 border border-warm-200 p-1">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            aria-pressed={p.active}
            onClick={() => onChange(p.value)}
            className={clsx(
              "rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors",
              p.active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 rounded-full border border-warm-200 bg-white px-3 py-2">
        <Calendar size={14} className="text-accent-600 shrink-0" />
        <input
          type="date"
          value={date}
          max={todayStr}
          onChange={(e) => {
            const v = e.target.value;
            if (v) onChange(v > todayStr ? todayStr : v);
          }}
          className="text-xs font-extrabold text-accent-700 outline-none bg-transparent"
          aria-label="Pick a date to see its week"
        />
      </label>
    </div>
  );
}
