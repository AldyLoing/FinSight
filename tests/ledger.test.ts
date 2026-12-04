import assert from 'node:assert/strict';
import test from 'node:test';
import { linkedBudgetStatus, summarizeMonth, type LedgerRow } from '../lib/finance/ledger';
import { monthRange } from '../lib/utils/period';

const month = '2026-12';
const timezone = 'Asia/Makassar';
const now = new Date('2026-12-07T05:00:00Z');
const rates = { IDR: 16000 };
const entry: LedgerRow = {
  id: 'description-1', account_id: 'rekening-1', occurred_at: '2026-12-04T06:00:00Z',
  amount: -1.5, currency: 'USD', budget_id: 'makan',
};

test('Batas bulan memakai kalender lokal, termasuk perubahan DST', () => {
  assert.equal(monthRange(month, timezone).from, '2026-11-30T16:00:00.000Z');
  assert.equal(monthRange(month, timezone).before, '2026-12-31T16:00:00.000Z');
  assert.equal(monthRange('2026-03', 'America/New_York').before, '2026-04-01T04:00:00.000Z');
  const rows = [
    { ...entry, amount: 10, currency: 'IDR', occurred_at: '2026-11-30T16:00:00.000Z' },
    { ...entry, amount: 900, currency: 'IDR', occurred_at: '2026-11-30T15:59:59.999Z' },
    { ...entry, amount: 800, currency: 'IDR', occurred_at: '2026-12-07T05:00:00.001Z' },
  ];
  assert.deepEqual(summarizeMonth(rows, month, timezone, now, 'IDR', rates).totals, { income: 10, expense: 0, net: 10 });
});

test('Arus kas mengonversi mata uang, melewati transfer, dan cocok dengan grafik', () => {
  const result = summarizeMonth([
    entry,
    { ...entry, amount: 40000, currency: 'IDR' },
    { ...entry, amount: -10, is_transfer: true },
    { ...entry, amount: 10, transfer_transaction_id: 'pasangan' },
  ], month, timezone, now, 'IDR', rates);

  assert.deepEqual(result.totals, { income: 40000, expense: 24000, net: 16000 });
  assert.equal(result.daily.length, 7);
  assert.deepEqual(result.daily.at(-1), { date: '2026-12-07', incomeCumulative: 40000, expenseCumulative: 24000 });
  assert.equal(summarizeMonth([entry], month, timezone, now, 'IDR', {}).totals.net, null);
});

test('Anggaran memakai tautan eksplisit dan mencakup hari terakhir', () => {
  const budgets = [{
    id: 'makan', name: 'Makan', start_date: '2026-12-01', end_date: '2026-12-04',
    currency: 'IDR', total_amount: 25000, alert_threshold: .8,
  }];
  const rows = [
    { ...entry, occurred_at: '2026-12-04T15:59:59.999Z' },
    { ...entry, occurred_at: '2026-12-04T16:00:00.000Z' },
    { ...entry, budget_id: 'lain' },
    { ...entry, is_transfer: true },
  ];
  const [budget] = linkedBudgetStatus(budgets, rows, timezone, rates);
  assert.equal(budget.spent, 24000);
  assert.equal(budget.remaining, 1000);
  assert.equal(budget.status, 'warning');
  assert.equal(linkedBudgetStatus(budgets, rows, timezone, {})[0].spent, null);
});
