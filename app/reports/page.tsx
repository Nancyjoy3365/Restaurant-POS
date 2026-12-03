"use client";

import Link from "next/link";
import { useStoredDateRange } from "@/lib/hooks/useStoredDateRange";
import clsx from "clsx";
import {
  Calendar,
  TrendingUp,
  PiggyBank,
  Users2,
  Scale,
  Truck,
  Boxes,
  Banknote,
  Smartphone,
  BarChart3,
  Wallet,
  ArrowDownRight,
  AlertTriangle,
} from "lucide-react";
import { useIngredients, useRecipes, useStockPurchases, useVendorPayments, useVendors } from "@/lib/hooks/useInventory";
import { useLeaveRecords, useShifts, useStaff } from "@/lib/hooks/useStaff";
import { usePayments, useReceipts } from "@/lib/hooks/useBilling";
import { useMenu } from "@/lib/hooks/useMenu";
import { useAllTickets } from "@/lib/hooks/useOrders";
import { formatKES } from "@/lib/utils";
import {
  computeNetBreakdown,
  revenueByPaymentMethod,
  itemsSoldReport,
  salesByWaiter,
} from "@/lib/reports";
import { payoutForRange, paidLeaveAmountInRange } from "@/lib/payroll";
import { NetTrendChart, type NetTrendPoint } from "@/components/reports/NetTrendChart";
import { ItemsSoldTable } from "@/components/reports/ItemsSoldTable";
import { WaiterSalesTable } from "@/components/reports/WaiterSalesTable";
import type { PaymentMethod } from "@/lib/types";

const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  mpesa: "M-Pesa",
  cash: "Cash",
};
const PAYMENT_METHOD_ICON: Record<PaymentMethod, typeof Wallet> = {
  mpesa: Smartphone,
  cash: Banknote,
};

function toDateInputValue(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Trend chart is capped to ~2 months of daily bars — beyond that it stops
// being readable as a "small trend chart" and just slows down the page for
// no benefit, so it's hidden past this length rather than rendered dense.
const MAX_TREND_DAYS = 62;

export default function ReportsPage() {
  const { menu } = useMenu();
  const { tickets } = useAllTickets();
  const { recipes } = useRecipes();
  const { staff } = useStaff();
  const { shifts } = useShifts();
  const { payments } = usePayments();
  const { leaveRecords } = useLeaveRecords();
  const { ingredients } = useIngredients();
  const { vendors } = useVendors();
  const { stockPurchases } = useStockPurchases();
  const { vendorPayments } = useVendorPayments();

  const todayStr = toDateInputValue(new Date());
  // Kept in the browser tab so a refresh doesn't throw the picked dates away.
  const [fromDate, toDate, setDateRange] = useStoredDateRange("financial-summary", todayStr);

  const rangeStart = new Date(`${fromDate}T00:00:00`);
  const rangeEndInput = new Date(`${toDate}T23:59:59.999`);
  // If "to" ends up before "from" (e.g. mid-edit), just treat it as a
  // single-day range on "from" rather than showing an empty/negative range.
  const rangeEnd = rangeEndInput < rangeStart
    ? new Date(
        rangeStart.getFullYear(),
        rangeStart.getMonth(),
        rangeStart.getDate(),
        23, 59, 59, 999
      )
    : rangeEndInput;
  const { receipts } = useReceipts({ start: rangeStart, end: rangeEnd });

  // Every figure on this page — the top cards, the hero Net number, and each
  // day of the trend chart below — comes from this one function called with
  // different [start, end] windows, so they can never quietly disagree.
  const breakdown = computeNetBreakdown(
    receipts,
    recipes,
    ingredients,
    staff,
    shifts,
    payments,
    leaveRecords,
    vendorPayments,
    stockPurchases,
    rangeStart,
    rangeEnd
  );
  const marginPct =
    breakdown.revenue > 0 ? (breakdown.grossMargin / breakdown.revenue) * 100 : 0;

  // Margin is only meaningful once some sold dish has a recipe costed
  // against ingredients — with no COGS at all it would just read 100%.
  const cogsTracked = breakdown.cogs > 0;
  const moneyOut =
    breakdown.staffPayouts + breakdown.vendorPayments + breakdown.stockPurchases;

  const receiptsInRange = receipts.filter(
    (r) => r.issuedAt >= rangeStart.getTime() && r.issuedAt <= rangeEnd.getTime()
  );
  const revenueByMethod = revenueByPaymentMethod(receiptsInRange);

  const paidLeaveTotal = staff.reduce(
    (sum, member) =>
      sum + paidLeaveAmountInRange(member, shifts, leaveRecords, rangeStart, rangeEnd),
    0
  );
  const staffPayoutRows = staff
    .map((member) => ({
      member,
      payout: payoutForRange(member, shifts, payments, leaveRecords, rangeStart, rangeEnd),
    }))
    .filter((r) => r.payout > 0);

  const vendorPaymentsInRangeList = vendorPayments.filter(
    (p) => p.paidAt >= rangeStart.getTime() && p.paidAt <= rangeEnd.getTime()
  );
  const stockPurchasesInRangeList = stockPurchases.filter(
    (p) =>
      p.purchasedAt >= rangeStart.getTime() && p.purchasedAt <= rangeEnd.getTime()
  );

  const itemsSold = itemsSoldReport(receiptsInRange, menu);
  const waiterSales = salesByWaiter(receiptsInRange, tickets, staff);

  // One bar per calendar day in range, reusing the exact same breakdown
  // function above — this is what makes the trend chart trustworthy instead
  // of a second, potentially-inconsistent calculation.
  const trendPoints: NetTrendPoint[] = [];
  {
    const cursor = new Date(rangeStart);
    cursor.setHours(0, 0, 0, 0);
    const lastDay = new Date(rangeEnd);
    lastDay.setHours(0, 0, 0, 0);
    let guard = 0;
    while (cursor <= lastDay && guard < MAX_TREND_DAYS) {
      const dayStart = new Date(cursor);
      const dayEnd = new Date(cursor);
      dayEnd.setHours(23, 59, 59, 999);
      const dayBreakdown = computeNetBreakdown(
        receipts, recipes, ingredients, staff, shifts, payments,
        leaveRecords, vendorPayments, stockPurchases, dayStart, dayEnd
      );
      trendPoints.push({
        dateKey: toDateInputValue(cursor),
        label: cursor.toLocaleDateString("en-KE", { month: "short", day: "numeric" }),
        net: dayBreakdown.net,
      });
      cursor.setDate(cursor.getDate() + 1);
      guard++;
    }
  }

  const isSingleDay = fromDate === toDate;
  const rangeLabel = isSingleDay
    ? rangeStart.toLocaleDateString("en-KE", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : `${rangeStart.toLocaleDateString("en-KE", { month: "long", day: "numeric" })} – ${rangeEnd.toLocaleDateString("en-KE", { month: "long", day: "numeric", year: "numeric" })}`;

  return (
    <div className="flex-1 flex flex-col lg:h-full lg:overflow-hidden">
      <header className="sticky top-0 z-10 shrink-0 min-h-16 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-3 border-b border-warm-200 bg-white">
        <h1 className="text-xl font-black text-slate-900">Financial Summary</h1>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-full border border-warm-200 bg-white px-3 py-2">
            <Calendar size={14} className="text-accent-600 shrink-0" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => e.target.value && setDateRange(e.target.value, toDate)}
              className="text-xs font-extrabold text-accent-700 outline-none bg-transparent"
            />
          </label>
          <span className="text-xs font-extrabold text-slate-400">to</span>
          <label className="flex items-center gap-2 rounded-full border border-warm-200 bg-white px-3 py-2">
            <Calendar size={14} className="text-accent-600 shrink-0" />
            <input
              type="date"
              value={toDate}
              onChange={(e) => e.target.value && setDateRange(fromDate, e.target.value)}
              className="text-xs font-extrabold text-accent-700 outline-none bg-transparent"
            />
          </label>
        </div>
      </header>

      <main className="flex-1 lg:min-h-0 overflow-y-auto p-6 space-y-6">
        <p className="text-sm font-bold text-slate-500">{rangeLabel}</p>

        {/* The primary takeaway metric — largest, most prominent element on
            the page, positioned first. */}
        <div
          className={clsx(
            "rounded-2xl border-2 p-6",
            breakdown.net >= 0
              ? "border-status-free/40 bg-status-free/5"
              : "border-rose-300 bg-rose-50"
          )}
        >
          <div className="flex items-center gap-2 mb-1">
            <PiggyBank
              size={20}
              className={breakdown.net >= 0 ? "text-status-free" : "text-rose-600"}
            />
            <h2 className="font-extrabold text-slate-900">
              Net for the {isSingleDay ? "Day" : "Period"}
            </h2>
          </div>
          <p className="text-xs text-slate-500 font-semibold mb-2">
            Gross margin minus staff payouts, vendor payments, and stock
            purchases for the selected period — a rough operating result, not
            a full accounting P&amp;L.
          </p>
          <div
            className={clsx(
              "text-4xl sm:text-5xl font-black tracking-tight",
              breakdown.net >= 0 ? "text-status-free" : "text-rose-600"
            )}
          >
            {formatKES(breakdown.net)}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <StatCard
            icon={TrendingUp}
            label="Revenue"
            value={formatKES(revenueByMethod.total)}
            sub={`incl. ${formatKES(revenueByMethod.vat)} VAT collected`}
            tone="accent"
          >
            {(revenueByMethod.methods.length > 0 || revenueByMethod.unmatched !== 0) && (
              <div className="mt-3 pt-3 border-t border-accent-200/60 space-y-1.5">
                {revenueByMethod.methods.map(({ method, amount }) => (
                  <BreakdownRow
                    key={method}
                    icon={PAYMENT_METHOD_ICON[method] ?? Wallet}
                    label={PAYMENT_METHOD_LABEL[method] ?? method}
                    amount={amount}
                  />
                ))}
                {/* Payments should add up to revenue exactly — surface any
                    gap instead of letting the rows silently disagree. */}
                {revenueByMethod.unmatched !== 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle size={13} className="shrink-0" />
                      {revenueByMethod.unmatched > 0
                        ? "Not matched to a payment method"
                        : "Paid above the billed total"}
                    </span>
                    <span className="font-extrabold tabular-nums">
                      {formatKES(Math.abs(revenueByMethod.unmatched))}
                    </span>
                  </div>
                )}
              </div>
            )}
          </StatCard>
          <StatCard
            icon={Scale}
            label="Gross Margin"
            value={cogsTracked ? formatKES(breakdown.grossMargin) : "—"}
            sub={
              cogsTracked
                ? `${marginPct.toFixed(0)}% margin`
                : "Cost of goods isn't tracked yet, so margin can't be calculated"
            }
            tone="free"
          >
            {!cogsTracked && (
              <Link
                href="/inventory"
                className="inline-block mt-2 text-xs font-extrabold text-accent-700 hover:text-accent-800"
              >
                Set up item costs →
              </Link>
            )}
          </StatCard>
          <StatCard icon={ArrowDownRight} label="Expenses" value={formatKES(moneyOut)} tone="warm">
            <div className="mt-3 pt-3 border-t border-warm-200 space-y-1.5">
              <BreakdownRow icon={Users2} label="Staff payouts" amount={breakdown.staffPayouts} />
              <BreakdownRow icon={Truck} label="Vendor payments" amount={breakdown.vendorPayments} />
              <BreakdownRow icon={Boxes} label="Stock purchases" amount={breakdown.stockPurchases} />
              <div className="flex justify-between pt-1.5 border-t border-warm-200 text-xs font-extrabold text-slate-900">
                <span>Total expenses</span>
                <span className="tabular-nums">{formatKES(moneyOut)}</span>
              </div>
            </div>
          </StatCard>
        </div>

        {waiterSales.length > 0 && (
          <>
            <div className="flex items-center gap-3 pt-2">
              <h2 className="shrink-0 font-extrabold text-slate-900">Sales by Waiter</h2>
              <div className="flex-1 h-px bg-warm-200" />
              <span className="shrink-0 text-xs font-bold text-slate-500">
                Completed orders only
              </span>
            </div>
            <WaiterSalesTable rows={waiterSales} />
          </>
        )}

        {itemsSold.totalQty > 0 && (
          <>
            <div className="flex items-center gap-3 pt-2">
              <h2 className="shrink-0 font-extrabold text-slate-900">Sales by Item</h2>
              <div className="flex-1 h-px bg-warm-200" />
              <span className="shrink-0 text-xs font-bold text-slate-500 tabular-nums">
                {itemsSold.totalQty} items · {itemsSold.distinctMenuItems} menu items
              </span>
            </div>
            <ItemsSoldTable report={itemsSold} />
          </>
        )}

        {trendPoints.length > 1 && (
          <div className="rounded-xl border border-warm-200 bg-white p-5">
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 size={16} className="text-accent-600" />
              <h2 className="font-extrabold text-slate-900">Net Trend</h2>
            </div>
            <p className="text-xs text-slate-500 font-semibold mb-3">
              Net result for each day in the selected range.
            </p>
            <NetTrendChart points={trendPoints} />
          </div>
        )}

        {staffPayoutRows.length > 0 && (
          <div className="rounded-xl border border-warm-200 bg-white p-5">
            <h2 className="font-extrabold text-slate-900 mb-1">
              Staff Payouts
            </h2>
            <p className="text-xs text-slate-500 font-semibold mb-3">
              Daily-rate staff count per day clocked in; commission is sales
              within the selected period; monthly salaries are prorated across
              each day&rsquo;s month.
            </p>
            {paidLeaveTotal > 0 && (
              <div className="flex items-center justify-between rounded-lg bg-warm-50 px-3 py-2 mb-3 text-xs">
                <span className="font-bold text-slate-500">
                  Paid leave this period
                </span>
                <span className="font-extrabold text-slate-700">
                  {formatKES(paidLeaveTotal)}
                </span>
              </div>
            )}
            <div className="space-y-1.5">
              {staffPayoutRows.map(({ member, payout }) => (
                <div key={member.id} className="flex justify-between text-sm">
                  <span className="font-bold text-slate-700">
                    {member.name}{" "}
                    <span className="text-slate-400 font-semibold">
                      · {member.role}
                    </span>
                  </span>
                  <span className="font-extrabold text-slate-900">
                    {formatKES(payout)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {vendorPaymentsInRangeList.length > 0 && (
          <div className="rounded-xl border border-warm-200 bg-white p-5">
            <h2 className="font-extrabold text-slate-900 mb-1">
              Vendor Payments
            </h2>
            <p className="text-xs text-slate-500 font-semibold mb-3">
              Payouts recorded to vendors in the selected period.
            </p>
            <div className="space-y-1.5">
              {vendorPaymentsInRangeList.map((p) => {
                const vendor = vendors.find((v) => v.id === p.vendorId);
                return (
                  <div key={p.id} className="flex justify-between text-sm">
                    <span className="font-bold text-slate-700">
                      {vendor?.name ?? "Unknown vendor"}{" "}
                      <span className="text-slate-400 font-semibold">
                        · {p.method === "mpesa" ? "M-Pesa" : "Cash"}
                        {p.method === "mpesa" && p.reference
                          ? ` · Code: ${p.reference}`
                          : ""}
                      </span>
                    </span>
                    <span className="font-extrabold text-slate-900">
                      {formatKES(p.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {stockPurchasesInRangeList.length > 0 && (
          <div className="rounded-xl border border-warm-200 bg-white p-5">
            <h2 className="font-extrabold text-slate-900 mb-1">
              Stock Purchases
            </h2>
            <p className="text-xs text-slate-500 font-semibold mb-3">
              Purchases recorded from vendors in the selected period.
            </p>
            <div className="space-y-1.5">
              {stockPurchasesInRangeList.map((p) => {
                const ingredient = ingredients.find((i) => i.id === p.ingredientId);
                const vendor = vendors.find((v) => v.id === p.vendorId);
                return (
                  <div key={p.id} className="flex justify-between text-sm">
                    <span className="font-bold text-slate-700">
                      {ingredient?.name ?? "Deleted item"}{" "}
                      <span className="text-slate-400 font-semibold">
                        · {vendor?.name ?? "Unknown vendor"}
                      </span>
                    </span>
                    <span className="font-extrabold text-slate-900">
                      {formatKES(p.totalCost)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone,
  children,
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  sub?: string;
  tone: "accent" | "warm" | "free";
  children?: React.ReactNode;
}) {
  return (
    <div
      className={clsx(
        "rounded-xl border p-5",
        tone === "accent"
          ? "border-accent-200 bg-accent-50"
          : tone === "free"
          ? "border-status-free/30 bg-status-free/5"
          : "border-warm-200 bg-warm-50"
      )}
    >
      <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-500 uppercase tracking-wide mb-1">
        <Icon size={14} /> {label}
      </div>
      <div className="text-2xl font-black text-slate-900 tabular-nums">{value}</div>
      {sub && (
        <div className="text-[11px] font-semibold text-slate-400 mt-0.5">
          {sub}
        </div>
      )}
      {children}
    </div>
  );
}

function BreakdownRow({
  icon: Icon,
  label,
  amount,
}: {
  icon: typeof TrendingUp;
  label: string;
  amount: number;
}) {
  return (
    <div className="flex justify-between gap-2 text-xs font-bold text-slate-600">
      <span className="flex items-center gap-1.5">
        <Icon size={13} className="shrink-0" /> {label}
      </span>
      <span className="font-extrabold text-slate-900 tabular-nums">{formatKES(amount)}</span>
    </div>
  );
}
