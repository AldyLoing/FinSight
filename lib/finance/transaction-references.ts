import { ApiError } from '../api';
import type { LedgerClient } from './ledger-server';

export async function checkTransactionReferences(client: LedgerClient, userId: string, input: {
  account_id?: string;
  transfer_account_id?: string | null;
  budget_id?: string | null;
}) {
  const ids = Array.from(new Set([input.account_id, input.transfer_account_id].filter((id): id is string => Boolean(id))));
  const [accounts, budget] = await Promise.all([
    ids.length ? client.from('accounts').select('id').eq('user_id', userId).in('id', ids) : null,
    input.budget_id ? client.from('budgets').select('id').eq('user_id', userId).eq('id', input.budget_id) : null,
  ]);

  if (accounts?.error) throw accounts.error;
  if (budget?.error) throw budget.error;
  if ((accounts && accounts.data.length !== ids.length) || (budget && !budget.data.length)) {
    throw new ApiError(400, 'Rekening atau anggaran tidak tersedia.');
  }
}
