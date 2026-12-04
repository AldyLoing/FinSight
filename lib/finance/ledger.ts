import { convertKnownRate, moneyDigits } from '../utils/currency';
import { calendarFormatter, monthRange, shiftDate } from '../utils/period';

export interface LedgerRow {
  id: string;
  occurred_at: string;
  amount: number;
  currency: string;
  description?: string | null;
  category?: string | null;
  account_id: string;
  budget_id?: string | null;
  is_transfer?: boolean | null;
  transfer_transaction_id?: string | null;
}

export interface LedgerBudget {
  id: string;
  name: string;
  currency?: string | null;
  start_date: string;
  end_date?: string | null;
  total_amount: number;
  alert_threshold?: number | null;
}

export function isTransfer(row: Pick<LedgerRow, 'is_transfer' | 'transfer_transaction_id'>) {
  return Boolean(row.is_transfer || row.transfer_transaction_id);
}

function minorAmount(amount: number, from: string, to: string, rates: Record<string, number>, factor: number) {
  const converted = convertKnownRate(Math.abs(amount), from, to, rates);
  return converted === null ? null : Math.round(converted * factor);
}

export function summarizeMonth(rows: LedgerRow[], month: string, timezone: string, asOf: Date, currency: string, rates: Record<string, number>) {
  const { first, nextDate } = monthRange(month, timezone);
  const local = calendarFormatter(timezone);
  const today = local.format(asOf);
  const factor = 10 ** moneyDigits(currency);
  const byDate = new Map<string, { income: number; expense: number; missing: boolean }>();
  for (const row of rows) {
    if (isTransfer(row)) continue;
    const inst = new Date(row.occurred_at);
    const date = local.format(inst);
    if (date < first || date >= nextDate || inst > asOf) continue;
    const point = byDate.get(date) ?? { income: 0, expense: 0, missing: false };
    const value = minorAmount(row.amount, row.currency, currency, rates, factor);
    if (value === null) point.missing = true;
    else if (row.amount >= 0) point.income += value;
    else point.expense += value;
    byDate.set(date, point);
  }

  let income = 0;
  let expense = 0;
  let unavailable = false;
  const daily = [];
  for (let date = first; date < nextDate && date <= today; date = shiftDate(date, 1)) {
    const point = byDate.get(date);
    if (point) {
      income += point.income;
      expense += point.expense;
      unavailable ||= point.missing;
    }
    daily.push({ date, incomeCumulative: unavailable ? null : income / factor, expenseCumulative: unavailable ? null : expense / factor });
  }
  const totals = unavailable ? { income: null, expense: null, net: null }
    : { income: income / factor, expense: expense / factor, net: (income - expense) / factor };
  return { totals, daily, unavailable };
}

export function linkedBudgetStatus(budgets: LedgerBudget[], rows: LedgerRow[], timezone: string, rates: Record<string, number>) {
  const local = calendarFormatter(timezone);
  const grouped = new Map<string, LedgerRow[]>();
  for (const row of rows) {
    if (!row.budget_id || row.amount >= 0 || isTransfer(row)) continue;
    const matched = grouped.get(row.budget_id) ?? [];
    matched.push(row);
    grouped.set(row.budget_id, matched);
  }
  return budgets.map(budget => {
    const currency = budget.currency || 'USD';
    const factor = 10 ** moneyDigits(currency);
    let spentMinor = 0;
    let unavailable = false;
    for (const row of grouped.get(budget.id) ?? []) {
      const day = local.format(new Date(row.occurred_at));
      if (day < budget.start_date || (budget.end_date && day > budget.end_date)) continue;
      const amount = minorAmount(row.amount, row.currency, currency, rates, factor);
      if (amount === null) unavailable = true;
      else spentMinor += amount;
    }
    const totalMinor = Math.round(budget.total_amount * factor);
    const ratio = totalMinor > 0 ? spentMinor / totalMinor : Number(spentMinor > 0);
    const status = spentMinor > totalMinor ? 'exceeded' : ratio >= (budget.alert_threshold ?? .8) ? 'warning' : 'on_track';
    return { ...budget, currency, spent: unavailable ? null : spentMinor / factor,
      remaining: unavailable ? null : (totalMinor - spentMinor) / factor, ratio, status: unavailable ? null : status };
  });
}

export type DashboardSummary = ReturnType<typeof summarizeMonth> & {
  month: string;
  timezone: string;
  currency: string;
  asOf: string;
  recent: LedgerRow[];
  attention: ReturnType<typeof linkedBudgetStatus>[number] | null;
  rates: Record<string, number>;
  rateStatus: 'live' | 'fallback' | 'unavailable' | 'not_needed';
  budgetUnavailable: boolean;
};
