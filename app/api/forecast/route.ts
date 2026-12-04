import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, getAuthUser } from '@/lib/db-server';
import { ApiError, handleApiError, parseBody } from '@/lib/api';
import { forecastInputSchema } from '@/lib/validation';
import { forecastCashflow } from '@/lib/finance/forecast';
import { convertKnownRate, getRateSnapshot } from '@/lib/utils/currency';
import { isTransfer } from '@/lib/finance/ledger';

export async function GET(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);

    const { data: forecasts, error } = await supabase
      .from('forecasts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;

    return NextResponse.json({ forecasts }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);

    const body = await parseBody(req, forecastInputSchema);
    const horizonDays = body.horizon_days ?? body.days ?? 90;

    const now = new Date();
    const cutoff = new Date(now.getTime() - 90 * 86400000);
    const [transactionResult, accountResult] = await Promise.all([
      supabase.from('transactions').select('*').eq('user_id', user.id)
        .gte('occurred_at', cutoff.toISOString()).lte('occurred_at', now.toISOString()),
      supabase.from('accounts').select('*').eq('user_id', user.id),
    ]);
    if (transactionResult.error) throw transactionResult.error;
    if (accountResult.error) throw accountResult.error;

    const transactions = transactionResult.data.filter(row => !isTransfer(row));
    const accounts = accountResult.data.filter(row => !row.archived && !row.hidden);
    const currency = accounts[0]?.currency || transactions[0]?.currency || 'IDR';
    const needsRates = [...transactions, ...accounts].some(row => row.currency !== currency);
    const snapshot = needsRates ? await getRateSnapshot() : { rates: {}, status: 'not_needed' as const };
    const convert = (amount: number, from: string) => {
      const result = convertKnownRate(amount, from, currency, snapshot.rates);
      if (result === null) throw new ApiError(400, 'Kurs yang diperlukan untuk proyeksi belum tersedia.');
      return result;
    };

    const forecast = forecastCashflow(
      transactions.map(row => ({ ...row, amount: convert(row.amount, row.currency), currency })),
      accounts.map(row => ({ ...row, balance: convert(row.balance, row.currency), currency })),
      horizonDays
    );
    forecast.details.currency = currency;
    forecast.details.rate_status = snapshot.status;

    // Save forecast
    const { data: savedForecast, error } = await supabase
      .from('forecasts')
      .insert([
        {
          user_id: user.id,
          horizon_days: horizonDays,
          summary: forecast.summary,
          details: forecast.details,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ forecast: savedForecast }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
