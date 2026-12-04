'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { moneyDigits, SUPPORTED_CURRENCIES } from '@/lib/utils/currency';
import { browserTimezone, calendarDate } from '@/lib/utils/period';
import { isTransfer, type LedgerRow } from '@/lib/finance/ledger';

export type TransactionAccount = { id: string; name: string; currency: string; balance: number; type: string; hidden?: boolean };
export type TransactionDetail = LedgerRow & { notes?: string | null };
export type TransactionBudget = { id: string; name: string };

const categories = [
  ['Food & Dining', 'Makan dan minum'], ['Transportation', 'Transportasi'], ['Shopping', 'Belanja'],
  ['Entertainment', 'Hiburan'], ['Bills & Utilities', 'Tagihan'], ['Healthcare', 'Kesehatan'], ['Education', 'Pendidikan'],
  ['Travel', 'Perjalanan'], ['Groceries', 'Belanja dapur'], ['Rent', 'Sewa'], ['Salary', 'Gaji'],
  ['Freelance', 'Pekerjaan lepas'], ['Investment', 'Investasi'], ['Other', 'Lainnya'],
].map(([value, label]) => ({ value, label }));

export { categories as transactionCategories };

interface Props {
  accounts: TransactionAccount[];
  budgets: TransactionBudget[];
  transaction?: TransactionDetail;
  restoreFocus?: HTMLElement | null;
  onClose: () => void;
  onSaved: () => void;
  onReconcile: () => Promise<void>;
  onUncertain: () => void;
}

export function TransactionForm({ accounts, budgets, transaction, restoreFocus, onClose, onSaved, onReconcile, onUncertain }: Props) {
  const date = transaction ? new Date(transaction.occurred_at) : new Date();
  const initialAccount = accounts.find(account => account.id === transaction?.account_id) ?? accounts[0];
  const [values, setValues] = useState({
    date: calendarDate(date, browserTimezone()),
    time: date.toTimeString().slice(0, 5),
    description: transaction?.description || '',
    notes: transaction?.notes || '',
    amount: transaction ? String(Math.abs(transaction.amount)) : '',
    type: transaction && transaction.amount >= 0 ? 'income' : 'expense',
    currency: transaction?.currency || initialAccount?.currency || 'IDR',
    account_id: initialAccount?.id || '',
    budget_id: transaction?.budget_id || '',
    category: transaction?.category || '',
  });
  const sending = useRef(false);
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState('');
  const readonly = transaction && isTransfer(transaction);
  const update = (key: keyof typeof values, value: string) => setValues(previous => ({ ...previous, [key]: value }));
  const categoryOptions = categories.some(category => category.value === values.category) || !values.category
    ? categories : [...categories, { value: values.category, label: values.category }];

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || uncertain || readonly) return;
    const amount = Number(values.amount.trim().replace(',', '.'));
    const occurredAt = new Date(values.date + 'T' + values.time + ':00');
    const factor = 10 ** moneyDigits(values.currency);
    if (!/^\d+(?:[.,]\d+)?$/.test(values.amount.trim()) || !Number.isFinite(amount) ||
        amount <= 0 || !Number.isSafeInteger(Math.round(amount * factor)) ||
        Number(amount.toFixed(moneyDigits(values.currency))) !== amount ||
        !values.account_id || !Number.isFinite(occurredAt.getTime())) {
      setError('Periksa nominal, rekening, tanggal, dan pecahan mata uang.');
      return;
    }
    sending.current = true;
    setPending(true);
    setError('');
    try {
      const response = await fetch(transaction ? '/api/transactions/' + transaction.id : '/api/transactions', {
        method: transaction ? 'PUT' : 'POST',
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_id: values.account_id, currency: values.currency, description: values.description,
          amount: values.type === 'income' ? amount : -amount, notes: values.notes,
          category: values.category || null, budget_id: values.type === 'expense' ? values.budget_id || null : null,
          occurred_at: transaction && values.date === calendarDate(date, browserTimezone()) && values.time === date.toTimeString().slice(0, 5)
            ? transaction.occurred_at : occurredAt.toISOString(),
        }),
      });
      if (response.ok) onSaved();
      else if (response.status >= 500) throw new Error('uncertain');
      else setError(response.status === 401 ? 'Sesi berakhir. Masuk kembali sebelum menyimpan.' : 'Transaksi belum tersimpan. Periksa isian dan coba lagi.');
    } catch {
      setUncertain(true);
      onUncertain();
      setError('Hasil penyimpanan belum pasti. Periksa riwayat sebelum mencoba mencatat lagi.');
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  return <Modal isOpen title={readonly ? 'Detail transfer' : transaction ? 'Ubah transaksi' : 'Catat transaksi'}
    onClose={onClose} sheet busy={pending} restoreFocus={restoreFocus}>
    {readonly ? <div className="space-y-3">
      <p>{transaction.description || 'Transfer internal'}</p>
      <p className="font-medium tabular-nums">{values.amount} {values.currency}</p>
      <p className="text-sm text-muted">{values.date} · {initialAccount?.name}</p>
    </div> : <form className="space-y-4" onSubmit={submit}>
      <Input label="Nominal" inputMode="decimal" placeholder="35000" data-dialog-focus value={values.amount} onChange={e => update('amount', e.target.value)} required />
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-1 text-sm font-medium">Jenis transaksi</legend>
        {[{ value: 'expense', label: 'Keluar' }, { value: 'income', label: 'Masuk' }].map(item =>
          <label key={item.value} className={`flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 ${values.type === item.value ? 'bg-sage' : ''}`}>
            <input name="type" type="radio" value={item.value} checked={values.type === item.value} onChange={e => update('type', e.target.value)} className="accent-accent" />
            {item.label}
          </label>)}
      </fieldset>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
        <Select label="Rekening" value={values.account_id} disabled={!!transaction} required onChange={e => {
          const account = accounts.find(item => item.id === e.target.value);
          if (account) setValues(previous => ({ ...previous, account_id: account.id, currency: account.currency }));
        }} options={[{ value: '', label: 'Pilih rekening' }, ...accounts.map(item => ({ value: item.id, label: item.name }))]} />
        <Select label="Mata uang" value={values.currency} disabled
          options={Array.from(new Set([...SUPPORTED_CURRENCIES.map(item => item.code), values.currency])).map(code => ({ value: code, label: code }))} />
      </div>
      <Input label="Keterangan" value={values.description} onChange={e => update('description', e.target.value)} maxLength={200} required />
      <Select label="Kategori" value={values.category} onChange={e => update('category', e.target.value)}
        options={[{ value: '', label: 'Tanpa kategori' }, ...categoryOptions]} />
      {values.type === 'expense' && <Select label="Anggaran" value={values.budget_id} onChange={e => update('budget_id', e.target.value)}
        options={[{ value: '', label: 'Tanpa anggaran' }, ...budgets.map(item => ({ value: item.id, label: item.name }))]} />}
      <div className="grid grid-cols-2 gap-3">
        <Input label="Tanggal" type="date" value={values.date} onChange={e => update('date', e.target.value)} required />
        <Input label="Jam" type="time" value={values.time} onChange={e => update('time', e.target.value)} required />
      </div>
      <label className="block text-sm font-medium">Catatan (opsional)
        <textarea className="field mt-1" rows={2} maxLength={2000} value={values.notes} onChange={e => update('notes', e.target.value)} />
      </label>
      {error && <p className="error-message" role="alert">{error}</p>}
      <div className="sticky bottom-0 flex gap-2 border-t border-line bg-surface py-3 sm:static">
        {uncertain ? <Button type="button" isLoading={pending} onClick={async () => {
          setPending(true);
          try { await onReconcile(); onClose(); } catch { setError('Riwayat belum bisa dimuat. Coba lagi.'); }
          finally { setPending(false); }
        }}>Muat ulang riwayat</Button> : <Button type="submit" className="flex-1" isLoading={pending}>Simpan transaksi</Button>}
        <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>{uncertain ? 'Tutup' : 'Batal'}</Button>
      </div>
    </form>}
  </Modal>;
}
