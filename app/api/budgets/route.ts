import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, getAuthUser } from '@/lib/db-server';
import { ApiError, handleApiError, parseBody } from '@/lib/api';
import { budgetInputSchema } from '@/lib/validation';
import { linkedBudgetStatus } from '@/lib/finance/ledger';
import { readBudgetLedger } from '@/lib/finance/ledger-server';
import { getRateSnapshot } from '@/lib/utils/currency';
import { validTimezone } from '@/lib/utils/period';

export async function GET(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);

    const { searchParams } = new URL(req.url);
    const timezone = searchParams.get('timezone') || 'UTC';
    if (!validTimezone(timezone)) throw new ApiError(400, 'Zona waktu tidak valid.');

    const { data: budgets, error } = await supabase
      .from('budgets')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (searchParams.get('includeSpent') === 'false') {
      return NextResponse.json({ budgets: budgets ?? [] }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    const rows = await readBudgetLedger(supabase, user.id, budgets || [], timezone, new Date().toISOString());
    const currencyByBudget = new Map(budgets?.map(budget => [budget.id, budget.currency || 'USD']));
    const needsRates = rows.some(row => currencyByBudget.has(row.budget_id) && currencyByBudget.get(row.budget_id) !== row.currency);
    const snapshot = needsRates ? await getRateSnapshot() : null;
    const statuses = linkedBudgetStatus(budgets || [], rows, timezone, snapshot?.rates ?? {});
    return NextResponse.json({
      budgets: budgets?.map((budget, i) => ({
        ...budget, spent: statuses[i].spent, remaining: statuses[i].remaining, status: statuses[i].status,
      })) ?? [],
      rateStatus: snapshot?.status ?? 'not_needed',
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);
    const body = await parseBody(req, budgetInputSchema);

    const { data: budget, error } = await supabase
      .from('budgets')
      .insert([
        {
          user_id: user.id,
          name: body.name,
          category_id: body.category_id,
          start_date: body.start_date,
          end_date: body.end_date,
          period: body.period || 'monthly',
          carry_over: body.carry_over !== undefined ? body.carry_over : true,
          total_amount: body.total_amount,
          alert_threshold: body.alert_threshold ?? 0.8,
          currency: body.currency || 'USD',
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ budget }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
