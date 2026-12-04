"use client";

import { useMenu } from "@/lib/hooks/useMenu";
import { useReceipts } from "@/lib/hooks/useBilling";
import { useStoredDateRange } from "@/lib/hooks/useStoredDateRange";
import { itemsWeekMonthReport } from "@/lib/reports";
import { weekMonthPeriods } from "@/lib/performance";
import { toDateInputValue } from "@/components/performance/DateRangeFilter";
import { ReportsHeader } from "@/components/reports/ReportsHeader";
import { ItemsWeekMonthTable } from "@/components/reports/ItemsWeekMonthTable";

// Financial Summary → "Items by Week & Month" tab: units sold per item in
// the same week/month windows as the Performance Tracker's waiter table,
// measured back from the end of the picked range (capped at today).
export default function ItemsByWeekMonthPage() {
  const { menu } = useMenu();

  const todayStr = toDateInputValue(new Date());
  // Same stored range as the Summary tab, so switching tabs keeps the dates.
  const [fromDate, toDate, setDateRange] = useStoredDateRange("financial-summary", todayStr);

  const rangeStart = new Date(`${fromDate}T00:00:00`);
  const rangeEndInput = new Date(`${toDate}T23:59:59.999`);
  const rangeEnd =
    rangeEndInput < rangeStart
      ? new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate(), 23, 59, 59, 999)
      : rangeEndInput;

  const now = new Date();
  const asOf = rangeEnd > now ? now : rangeEnd;
  const asOfIsToday = asOf.toDateString() === now.toDateString();
  const periods = weekMonthPeriods(asOf);

  // Receipts from the start of last month (or the previous week, if earlier)
  // through the end of the as-of day — ending at the end of that day keeps
  // the request key stable between renders.
  const fetchStart =
    periods.lastMonth.start < periods.previousWeek.start
      ? periods.lastMonth.start
      : periods.previousWeek.start;
  const fetchEnd = new Date(asOf.getFullYear(), asOf.getMonth(), asOf.getDate(), 23, 59, 59, 999);
  const { receipts, isLoading } = useReceipts({ start: fetchStart, end: fetchEnd });

  const groups = itemsWeekMonthReport(receipts, menu, periods);

  return (
    <div className="flex-1 flex flex-col lg:h-full lg:overflow-hidden">
      <ReportsHeader from={fromDate} to={toDate} onChange={setDateRange} />

      <main className="flex-1 lg:min-h-0 overflow-y-auto p-6 space-y-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">Items by Week &amp; Month</h2>
          <p className="text-xs font-semibold text-slate-500 mt-0.5">
            Units sold · weeks run Sunday to Saturday · last month covers the same days as this
            month
            {!asOfIsToday &&
              ` · as of ${asOf.toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}`}
          </p>
        </div>

        {groups.length > 0 ? (
          <ItemsWeekMonthTable groups={groups} periods={periods} isToday={asOfIsToday} />
        ) : (
          <p className="text-slate-400 font-semibold text-center py-16">
            {isLoading ? "Loading item sales…" : "No items sold in these weeks or months."}
          </p>
        )}
      </main>
    </div>
  );
}
