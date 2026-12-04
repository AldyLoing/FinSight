import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, parseQuery } from '@/lib/api';
import { createServerClient, getAuthUser } from '@/lib/db-server';
import { dashboardQuerySchema } from '@/lib/validation';
import { calendarDate, monthRange } from '@/lib/utils/period';
import { getRateSnapshot } from '@/lib/utils/currency';
import { isTransfer, linkedBudgetStatus, summarizeMonth, type DashboardSummary } from '@/lib/finance/ledger';
import { readBudgetLedger, readLedger } from '@/lib/finance/ledger-server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const client = createServerClient();
    const user = await getAuthUser(client);
    const { month, timezone, currency } = parseQuery(req, dashboardQuerySchema);
    const now = new Date();
    const asOf = now.toISOString();
    const today = calendarDate(now, timezone);
    const current = month === today.slice(0, 7);
    const { from, before } = monthRange(month, timezone);

    const [rows, budgets] = await Promise.all([
      readLedger(client, user.id, { from, before, asOf }),
      current ? client.from('budgets').select('id,name,currency,start_date,end_date,total_amount,alert_threshold')
        .eq('user_id', user.id).lte('start_date', today)
        .or(`end_date.is.null,end_date.gte.${today}`)
        .then(result => { if (result.error) throw result.error; return result.data ?? []; })
        : Promise.resolve([]),
    ]);
    const budgetRows = await readBudgetLedger(client, user.id, budgets, timezone, asOf);
    const accountResult = await client.from('accounts').select('currency').eq('user_id', user.id);
    if (accountResult.error) throw accountResult.error;
    const budgetCurrencies = new Map(budgets.map(budget => [budget.id, budget.currency || 'USD']));
    const needsRates = rows.some(row => !isTransfer(row) && row.currency !== currency)
      || accountResult.data.some(account => account.currency !== currency)
      || budgetRows.some(row => budgetCurrencies.has(row.budget_id) && budgetCurrencies.get(row.budget_id) !== row.currency);
    const snapshot = needsRates ? await getRateSnapshot() : { rates: {}, status: 'not_needed' as const };
    const aggregates = summarizeMonth(rows, month, timezone, now, currency, snapshot.rates);
    const statuses = linkedBudgetStatus(budgets, budgetRows, timezone, snapshot.rates);
    const attention = statuses.filter(item => item.status === 'warning' || item.status === 'exceeded')
      .sort((a, b) => Number(b.status === 'exceeded') - Number(a.status === 'exceeded')
        || b.ratio - a.ratio || a.id.localeCompare(b.id))[0] ?? null;
    const result: DashboardSummary = {
      ...aggregates, month, timezone, currency, asOf, recent: rows.slice(0, 5), attention,
      rates: snapshot.rates, rateStatus: aggregates.unavailable ? 'unavailable' : snapshot.status,
      budgetUnavailable: !current || statuses.some(item => item.spent === null),
    };
    return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return handleApiError(error);
  }
}
