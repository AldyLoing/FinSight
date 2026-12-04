import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, getAuthUser } from '@/lib/db-server';
import { ApiError, handleApiError, parseBody, parseQuery } from '@/lib/api';
import { transactionInputSchema, transactionQuerySchema } from '@/lib/validation';
import { checkTransactionReferences } from '@/lib/finance/transaction-references';

export async function GET(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);

    const { account_id: accountId, from, to, before, after_date, after_id, category, search, kind, actual, limit } = parseQuery(req, transactionQuerySchema);

    let query = supabase
      .from('transactions')
      .select('*, accounts!transactions_account_id_fkey(name)')
      .eq('user_id', user.id)
      .order('occurred_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit);

    if (accountId) {
      query = query.eq('account_id', accountId);
    }

    if (from) {
      query = query.gte('occurred_at', from);
    }

    if (to) {
      query = query.lte('occurred_at', to);
    }

    if (actual === 'true') query = query.lte('occurred_at', new Date().toISOString());
    if (before) query = query.lt('occurred_at', before);
    if (Boolean(after_date) !== Boolean(after_id)) throw new ApiError(400, 'Posisi halaman tidak valid.');
    if (after_date && after_id) {
      query = query.or(`occurred_at.lt.${after_date},and(occurred_at.eq.${after_date},id.lt.${after_id})`);
    }
    if (category) query = query.eq('category', category);
    if (search) query = query.ilike('description', `%${search}%`);
    if (kind === 'transfer') query = query.or('is_transfer.is.true,transfer_transaction_id.not.is.null');
    if (kind === 'income' || kind === 'expense') {
      query = query.or('is_transfer.is.false,is_transfer.is.null').is('transfer_transaction_id', null);
      query = kind === 'income' ? query.gte('amount', 0) : query.lt('amount', 0);
    }

    const { data: rawTransactions, error } = await query;

    if (error) throw error;

    // Map to frontend format
    const transactions = (rawTransactions || []).map((tx: any) => ({
      id: tx.id,
      date: tx.occurred_at,
      description: tx.description,
      amount: tx.amount,
      type: tx.amount >= 0 ? 'income' : 'expense',
      category: tx.category || null,
      account_id: tx.account_id,
      account_name: tx.accounts?.name || 'Unknown',
      notes: tx.notes,
      merchant: tx.merchant,
      currency: tx.currency,
      occurred_at: tx.occurred_at,
      created_at: tx.created_at,
      budget_id: tx.budget_id,
      is_transfer: tx.is_transfer,
      transfer_transaction_id: tx.transfer_transaction_id,
    }));

    return NextResponse.json({ transactions }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const user = await getAuthUser(supabase);
    const body = await parseBody(req, transactionInputSchema);
    await checkTransactionReferences(supabase, user.id, body);

    // Insert transaction
    const { data: transaction, error } = await supabase
      .from('transactions')
      .insert([
        {
          user_id: user.id,
          account_id: body.account_id,
          amount: body.amount,
          currency: body.currency || 'USD',
          description: body.description,
          category: body.category,
          merchant: body.merchant,
          notes: body.notes,
          budget_id: body.budget_id,
          occurred_at: body.occurred_at || new Date().toISOString(),
          is_transfer: body.is_transfer || false,
          transfer_account_id: body.transfer_account_id,
          recurring_rule: body.recurring_rule,
        },
      ])
      .select()
      .single();

    if (error) throw error;

    // Note: Account balance is automatically updated by database trigger
    // No manual balance update needed here

    // Insert splits if provided
    if (body.splits && body.splits.length > 0) {
      const splits = body.splits.map((split) => ({
        transaction_id: transaction.id,
        user_id: user.id,
        category_id: split.category_id,
        amount: split.amount,
        note: split.note,
      }));

      const { error: splitsError } = await supabase
        .from('transaction_splits')
        .insert(splits);

      if (splitsError) throw splitsError;
    }

    return NextResponse.json({ transaction }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
