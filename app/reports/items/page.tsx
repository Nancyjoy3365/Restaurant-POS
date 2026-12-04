"use client";

import { useMenu } from "@/lib/hooks/useMenu";
import { useReceipts } from "@/lib/hooks/useBilling";
import { useStoredDateRange } from "@/lib/hooks/useStoredDateRange";
import { itemsPeriodComparisonReport, itemsSoldReport, itemsWeekMonthReport } from "@/lib/reports";
import { weekMonthPeriods } from "@/lib/performance";
import { isPresetRange, toDateInputValue } from "@/components/performance/DateRangeFilter";
import { ReportsHeader } from "@/components/reports/ReportsHeader";
import { ItemsWeekMonthTable } from "@/components/reports/ItemsWeekMonthTable";
import { ItemsPeriodComparisonTable } from "@/components/reports/ItemsPeriodComparisonTable";

const DAY_MS = 86_400_000;

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

// Financial Summary → "Items by Week & Month" tab. Works like the
// Performance Tracker's tables:
// - This week / This month / Last month, or a single day: the week & month
//   table, measured back from the end of the picked range (capped at today).
// - Any other from–to dates: exactly those dates vs the same number of days
//   just before them.
export default function ItemsByWeekMonthPage() {
  const { menu } = useMenu();

  const todayStr = toDateInputValue(new Date());
  // Same stored range as the Summary tab, so switching tabs keeps the dates.
  const [fromDate, toDate, setDateRange] = useStoredDateRange("financial-summary", todayStr);

  const rangeStart = new Date(`${fromDate}T00:00:00`);
  const rangeEndInput = new Date(`${toDate}T23:59:59.999`);
  const rangeEnd = rangeEndInput < rangeStart ? endOfDay(rangeStart) : rangeEndInput;

  const now = new Date();
  const asOf = rangeEnd > now ? now : rangeEnd;
  const asOfIsToday = asOf.toDateString() === now.toDateString();
  const periods = weekMonthPeriods(asOf);

  const isSingleDay = rangeStart.toDateString() === rangeEnd.toDateString();
  const weekMonthView = isSingleDay || isPresetRange(fromDate, toDate);
  const singleDayPick = isSingleDay && !asOfIsToday;

  // Custom dates: the same number of whole days just before the range.
  const days = Math.round((rangeEnd.getTime() + 1 - rangeStart.getTime()) / DAY_MS);
  const previous = {
    start: new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate() - days),
    end: new Date(rangeStart.getTime() - 1),
  };

  // One fetch covering whichever windows the table needs; ending at the end
  // of a day keeps the request key stable between renders.
  const weekMonthStart =
    periods.lastMonth.start < periods.previousWeek.start
      ? periods.lastMonth.start
      : periods.previousWeek.start;
  const fetchStart = weekMonthView ? weekMonthStart : previous.start;
  const fetchEnd = weekMonthView ? endOfDay(asOf) : rangeEnd;
  const { receipts, isLoading } = useReceipts({ start: fetchStart, end: fetchEnd });

  const weekMonthGroups = weekMonthView ? itemsWeekMonthReport(receipts, menu, periods) : [];
  const comparisonGroups = weekMonthView
    ? []
    : itemsPeriodComparisonReport(receipts, menu, { start: rangeStart, end: rangeEnd }, previous);

  // A single past day: that day's units per item for the "Selected Period" column.
  const selectedDay = singleDayPick
    ? {
        date: rangeStart,
        units: new Map(
          itemsSoldReport(
            receipts.filter(
              (r) => r.issuedAt >= rangeStart.getTime() && r.issuedAt <= rangeEnd.getTime()
            ),
            menu
          ).groups.flatMap((g) => g.rows.map((r) => [r.key, r.total] as const))
        ),
      }
    : undefined;

  const hasRows = weekMonthView ? weekMonthGroups.length > 0 : comparisonGroups.length > 0;

  return (
    <div className="flex-1 flex flex-col lg:h-full lg:overflow-hidden">
      <ReportsHeader from={fromDate} to={toDate} onChange={setDateRange} withPresets />

      <main className="flex-1 lg:min-h-0 overflow-y-auto p-6 space-y-4">
        <div>
          <h2 className="text-lg font-black text-slate-900">
            {weekMonthView ? <>Items by Week &amp; Month</> : "Items in Selected Dates"}
          </h2>
          <p className="text-xs font-semibold text-slate-500 mt-0.5">
            {weekMonthView ? (
              <>
                Units sold · weeks run Sunday to Saturday · last month covers the same days as
                this month
                {!asOfIsToday &&
                  ` · as of ${asOf.toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}`}
              </>
            ) : (
              <>
                Units sold · compared with the same number of days just before · pick This week,
                This month or Last month for the weekly &amp; monthly view
              </>
            )}
          </p>
        </div>

        {!hasRows ? (
          <p className="text-slate-400 font-semibold text-center py-16">
            {isLoading
              ? "Loading item sales…"
              : weekMonthView
              ? "No items sold in these weeks or months."
              : "No items sold in these dates."}
          </p>
        ) : weekMonthView ? (
          <ItemsWeekMonthTable
            groups={weekMonthGroups}
            periods={periods}
            isToday={asOfIsToday}
            selectedDay={selectedDay}
          />
        ) : (
          <ItemsPeriodComparisonTable
            groups={comparisonGroups}
            selected={{ start: rangeStart, end: rangeEnd }}
            previous={previous}
            days={days}
          />
        )}
      </main>
    </div>
  );
}
