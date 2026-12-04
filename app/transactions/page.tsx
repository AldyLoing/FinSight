'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { TransactionForm, type TransactionAccount, type TransactionBudget, type TransactionDetail, transactionCategories } from '@/components/transactions/TransactionForm';
import { readJSON } from '@/lib/utils/request';
import { browserTimezone, calendarDate, dateBoundary, monthPattern, monthRange, shiftDate } from '@/lib/utils/period';
import { getRateSnapshot, ledgerMoney, convertKnownRate, SUPPORTED_CURRENCIES } from '@/lib/utils/currency';
import { isTransfer } from '@/lib/finance/ledger';

type TransactionRow = TransactionDetail & { account_name: string };
const PAGE_SIZE = 50;
const kinds = [
  { value: '', label: 'Semua jenis' }, { value: 'expense', label: 'Keluar' },
  { value: 'income', label: 'Masuk' }, { value: 'transfer', label: 'Transfer' },
];

export default function TransactionsPage() {
  return <Suspense fallback={<Frame><p role="status">Memuat transaksi…</p></Frame>}><Transactions /></Suspense>;
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh pb-20 lg:pb-0 lg:pl-52"><Navigation />
    <main className="mx-auto max-w-[1320px] space-y-4 px-4 py-5 sm:px-7 lg:py-7">{children}</main>
  </div>;
}

function Transactions() {
  const params = useSearchParams();
  const initialMonth = params.get('month') ?? '';
  const directId = params.get('id');
  const [kind, setKind] = useState('');
  const [account, setAccount] = useState('');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [data, setData] = useState<TransactionRow[]>([]);
  const [currency, setCurrency] = useState('IDR');
  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof getRateSnapshot>>>();
  const [accounts, setAccounts] = useState<TransactionAccount[]>();
  const [budgets, setBudgets] = useState<TransactionBudget[]>();
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [queryKey, setQueryKey] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pendingReconciliation, setPendingReconciliation] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  const [editing, setEditing] = useState<TransactionDetail>();
  const [detail, setDetail] = useState<TransactionDetail>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [creating, setCreating] = useState(false);
  const [loadingForm, setLoadingForm] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setTerm(search.trim()), 220);
    return () => clearTimeout(timeout);
  }, [search]);

  const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
  const zone = browserTimezone();
  const effectiveMonth = monthPattern.test(initialMonth) ? initialMonth : '';
  if (account) query.set('account_id', account);
  if (kind) query.set('kind', kind);
  if (category) query.set('category', category);
  if (term) query.set('search', term);
  if (start) query.set('from', dateBoundary(start, zone));
  if (end) query.set('before', dateBoundary(shiftDate(end, 1), zone));
  if (effectiveMonth && !start && !end) {
    const range = monthRange(effectiveMonth, zone);
    query.set('from', range.from);
    query.set('before', range.before);
    if (effectiveMonth === calendarDate(new Date(), zone).slice(0, 7)) query.set('actual', 'true');
  }
  const requestKey = query.toString();
  const refreshList = useCallback(async (signal?: AbortSignal) => {
    const result = await readJSON<{transactions: TransactionRow[]}>('/api/transactions?' + requestKey, signal);
    if (signal?.aborted) return;
    setData(result.transactions);
    setQueryKey(requestKey);
    setMore(result.transactions.length === PAGE_SIZE);
  }, [requestKey]);

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError('');
    refreshList(abort.signal)
      .catch(err => { if (!abort.signal.aborted) setError(err.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [refreshList, revision]);

  useEffect(() => {
    const abort = new AbortController();
    readJSON<{accounts: TransactionAccount[]}>('/api/accounts', abort.signal)
      .then(data => { if (!abort.signal.aborted) setAccounts(data.accounts); })
      .catch(err => { if (!abort.signal.aborted) setFormError(err.message); });
    return () => abort.abort();
  }, [revision]);

  useEffect(() => {
    if (data.some(row => row.currency !== currency && !isTransfer(row))) void getRateSnapshot().then(setSnapshot);
  }, [currency, data]);

  const openDetail = useCallback(async (id: string, signal?: AbortSignal) => {
    try {
      const result = await readJSON<{transaction: TransactionDetail}>('/api/transactions/' + encodeURIComponent(id), signal);
      if (!signal?.aborted) { setDetail(result.transaction); setDetailError(''); }
    } catch {
      if (!signal?.aborted) setFormError('Detail transaksi belum dapat dibuka.');
    }
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    if (directId) void openDetail(directId, abort.signal);
    return () => abort.abort();
  }, [directId, openDetail]);

  async function loadNext() {
    const last = data.at(-1);
    if (!last || loadingMore) return;
    setLoadingMore(true);
    setError('');
    try {
      const next = new URLSearchParams(requestKey);
      next.set('after_date', last.occurred_at);
      next.set('after_id', last.id);
      const result = await readJSON<{transactions: TransactionRow[]}>('/api/transactions?' + next);
      setData(rows => rows.at(-1)?.id === last.id ? [...rows, ...result.transactions] : rows);
      setMore(result.transactions.length === PAGE_SIZE);
    } catch {
      setError('Halaman berikutnya belum bisa dimuat.');
    } finally {
      setLoadingMore(false);
    }
  }

  async function openForm(transaction?: TransactionDetail) {
    if (!transaction) trigger.current = document.activeElement as HTMLElement;
    setLoadingForm(true);
    setFormError('');
    setDetailError('');
    try {
      const result = await readJSON<{budgets: TransactionBudget[]}>('/api/budgets?includeSpent=false');
      setBudgets(result.budgets);
      setEditing(transaction);
      setCreating(!transaction);
      setDetail(undefined);
      if (directId) window.history.replaceState(null, '', '/transactions' + (effectiveMonth ? '?month=' + effectiveMonth : ''));
    } catch {
      setFormError('Formulir belum bisa dimuat. Coba lagi.');
      if (transaction) setDetailError('Formulir belum bisa dimuat. Coba lagi.');
    } finally {
      setLoadingForm(false);
    }
  }

  function closeDetail() {
    setDetail(undefined);
    setDetailError('');
    setConfirmDelete(false);
    if (directId) window.history.replaceState(null, '', '/transactions' + (effectiveMonth ? '?month=' + effectiveMonth : ''));
  }

  async function deleteTransaction() {
    if (!detail || isTransfer(detail) || deleting) return;
    setDeleting(true);
    setDetailError('');
    try {
      const response = await fetch('/api/transactions/' + detail.id, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      closeDetail();
      setFeedback('Transaksi dihapus.');
      setRevision(value => value + 1);
    } catch {
      setDetailError('Hasil penghapusan belum bisa dipastikan. Tutup detail dan muat ulang riwayat.');
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  function closeForm() {
    setCreating(false);
    setEditing(undefined);
  }

  const rows = queryKey === requestKey ? data : [];
  const totals = rows.reduce((totals, row) => {
    if (isTransfer(row)) return totals;
    const converted = convertKnownRate(Math.abs(row.amount), row.currency, currency, snapshot?.rates ?? {});
    if (converted === null) return { ...totals, unavailable: true };
    return row.amount < 0 ? { ...totals, expense: totals.expense + converted } : { ...totals, income: totals.income + converted };
  }, { income: 0, expense: 0, unavailable: false });

  return <Frame>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="page-title">Transaksi</h1>
      {accounts && (accounts.length ? <Button disabled={pendingReconciliation} onClick={() => openForm()} isLoading={loadingForm}><Plus size={18} aria-hidden />Catat transaksi</Button>
        : <Link className="action" href="/accounts?new=1">Tambah rekening pertama</Link>)}
    </header>
    {formError && <p role="alert" className="error-message">{formError} <button className="underline" onClick={() => setRevision(value => value + 1)}>Muat ulang</button></p>}
    {pendingReconciliation && <p className="error-message" role="alert">Hasil simpan belum pasti. Periksa riwayat terbaru. <button className="underline" onClick={() => { setPendingReconciliation(false); setRevision(value => value + 1); }}>Sudah diperiksa</button></p>}
    {feedback && <p role="status" className="rounded-lg bg-sage p-3 text-sm">{feedback}</p>}
    <section className="panel" aria-label="Filter transaksi">
      {effectiveMonth && <div className="mb-3 flex items-center gap-3 text-sm">
        <span className="font-semibold">{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(effectiveMonth + '-01T00:00:00Z'))}</span>
        <Link className="text-accent underline" href="/transactions">Semua periode</Link>
      </div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <div className="col-span-2 lg:col-span-1"><Input label="Cari keterangan" type="search" maxLength={200} value={search} onChange={e => setSearch(e.target.value)} /></div>
        <Select label="Jenis" value={kind} onChange={e => setKind(e.target.value)} options={kinds} />
        <Select label="Rekening" value={account} onChange={e => setAccount(e.target.value)}
          options={[{ value: '', label: 'Semua rekening' }, ...(accounts ?? []).map(item => ({ value: item.id, label: item.name }))]} />
        <Select label="Kategori" value={category} onChange={e => setCategory(e.target.value)}
          options={[{ value: '', label: 'Semua kategori' }, ...transactionCategories]} />
        <Input label="Dari tanggal" type="date" value={start} max={end || undefined} onChange={e => setStart(e.target.value)} />
        <Input label="Sampai tanggal" type="date" value={end} min={start || undefined} onChange={e => setEnd(e.target.value)} />
      </div>
    </section>
    <section className="panel" aria-labelledby="ledger-title" aria-busy={loading}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="ledger-title" className="section-title">Riwayat</h2>
        <select aria-label="Mata uang ringkasan riwayat" className="field w-auto" value={currency} onChange={e => setCurrency(e.target.value)}>
          {SUPPORTED_CURRENCIES.map(item => <option key={item.code}>{item.code}</option>)}
        </select>
      </div>
      {error && <p className="error-message" role="alert">{error} <button className="underline" onClick={() => setRevision(value => value + 1)}>Coba lagi</button></p>}
      {loading ? <p role="status" className="py-6 text-muted">Memuat transaksi…</p> : !rows.length && !error
        ? <p className="py-6 text-muted">Belum ada transaksi yang cocok.</p> : <>
          {!!rows.length && <p className="mb-4 text-sm text-muted">
            {rows.length} transaksi ditampilkan · Masuk {ledgerMoney(totals.unavailable ? null : totals.income, currency)} · Keluar {ledgerMoney(totals.unavailable ? null : totals.expense, currency)}
            {totals.unavailable ? ' · Kurs belum lengkap' : snapshot?.status === 'fallback' && rows.some(row => row.currency !== currency) ? ' · Perkiraan kurs' : ''}
          </p>}
          <ul className="divide-y divide-line border-y border-line">
            {rows.map(row => <li key={row.id}>
              <button type="button" onClick={event => { trigger.current = event.currentTarget; void openDetail(row.id); }} className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 py-3 text-left hover:bg-paper sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,.6fr)_auto_auto]">
                <span className="text-xs text-muted max-sm:order-4 sm:text-sm">{new Date(row.occurred_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                <span className="min-w-0 break-words font-medium">{row.description || 'Transaksi'}<span className="block text-xs font-normal text-muted">{row.account_name}</span></span>
                <span className="hidden break-words text-sm text-muted sm:block">{isTransfer(row) ? 'Transfer' : transactionCategories.find(item => item.value === row.category)?.label || row.category || '—'}</span>
                <span className="text-right text-sm font-semibold tabular-nums">{ledgerMoney(row.amount, row.currency, true)}</span>
                <ChevronRight size={16} aria-hidden className="text-muted" />
              </button>
            </li>)}
          </ul>
          {more && <Button className="mt-4" variant="outline" isLoading={loadingMore} onClick={loadNext}>Muat transaksi berikutnya</Button>}
        </>}
    </section>
    <Modal isOpen={!!detail} restoreFocus={trigger.current} title={isTransfer(detail ?? {}) ? 'Detail transfer' : 'Detail transaksi'} onClose={closeDetail} sheet busy={deleting}>
      {detail && <div className="space-y-3">
        <h3 className="section-title" tabIndex={-1} data-dialog-focus>{detail.description || 'Transaksi'}</h3>
        <p className="font-serif text-2xl font-bold tabular-nums">{ledgerMoney(detail.amount, detail.currency, true)}</p>
        <p className="text-sm text-muted">{new Date(detail.occurred_at).toLocaleString('id-ID')} · {accounts?.find(account => account.id === detail.account_id)?.name || 'Rekening'}</p>
        {detail.notes && <p className="break-words">{detail.notes}</p>}
        {detailError && <p role="alert" className="error-message">{detailError}</p>}
        {!isTransfer(detail) && <div className="flex flex-wrap gap-2">
          {confirmDelete ? <>
            <p className="w-full text-danger">Hapus transaksi ini?</p>
            <Button variant="danger" isLoading={deleting} onClick={deleteTransaction}>Ya, hapus</Button>
            <Button variant="outline" disabled={deleting} onClick={() => setConfirmDelete(false)}>Batal</Button>
          </> : <>
            <Button variant="outline" disabled={!accounts || pendingReconciliation} isLoading={loadingForm} onClick={() => openForm(detail)}>Ubah</Button>
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>Hapus</Button>
          </>}
        </div>}
      </div>}
    </Modal>
    {(creating || editing) && accounts && budgets && <TransactionForm restoreFocus={trigger.current} transaction={editing} accounts={accounts} budgets={budgets}
      onClose={closeForm} onSaved={() => { closeForm(); setFeedback('Transaksi tersimpan.'); setRevision(value => value + 1); }}
      onUncertain={() => setPendingReconciliation(true)} onReconcile={async () => { await refreshList(); setFeedback('Periksa transaksi terbaru sebelum mencatat ulang.'); }} />}
  </Frame>;
}
