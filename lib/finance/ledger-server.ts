import type { createServerClient } from '../db-server';
import type { LedgerRow, LedgerBudget } from './ledger';
import { dateBoundary } from '../utils/period';

export type LedgerClient = ReturnType<typeof createServerClient>;

export async function readLedger(client: LedgerClient, userId: string, options: {
  from: string;
  before?: string;
  asOf: string;
  linkedOnly?: boolean;
}) {
  const rows: LedgerRow[] = [];
  let last: LedgerRow | undefined;
  const size = 500;

  while (true) {
    let query = client.from('transactions')
      .select('id,account_id,occurred_at,amount,currency,description,category,budget_id,is_transfer,transfer_transaction_id')
      .eq('user_id', userId).gte('occurred_at', options.from).lte('occurred_at', options.asOf)
      .order('occurred_at', { ascending: false }).order('id', { ascending: false }).limit(size);
    if (options.before) query = query.lt('occurred_at', options.before);
    if (options.linkedOnly) query = query.not('budget_id', 'is', null).lt('amount', 0);
    if (last) {
      query = query.or(`occurred_at.lt.${last.occurred_at},and(occurred_at.eq.${last.occurred_at},id.lt.${last.id})`);
    }
    const { data, error } = await query;
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
    last = data[data.length - 1];
  }
}

export function readBudgetLedger(client: LedgerClient, userId: string, budgets: LedgerBudget[], timezone: string, asOf: string) {
  const first = budgets.map(item => item.start_date).sort()[0];
  return first ? readLedger(client, userId, { from: dateBoundary(first, timezone), asOf, linkedOnly: true }) : Promise.resolve([]);
}
