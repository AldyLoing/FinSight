'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowDownLeft, ArrowRight, ArrowUpRight, BookOpen, Plus, Scale } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { Cashflow } from '@/components/charts/Cashflow';
import { TransactionForm, type TransactionAccount, type TransactionBudget, transactionCategories } from '@/components/transactions/TransactionForm';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { readJSON } from '@/lib/utils/request';
import { browserTimezone, calendarDate, monthPattern } from '@/lib/utils/period';
import { convertKnownRate, ledgerMoney, SUPPORTED_CURRENCIES } from '@/lib/utils/currency';
import { isTransfer, type DashboardSummary } from '@/lib/finance/ledger';

export default function DashboardPage() {
  return <Suspense fallback={<DashboardFrame><p role="status">Memuat ringkasan…</p></DashboardFrame>}><Dashboard /></Suspense>;
}

function DashboardFrame({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh pb-20 lg:pb-0 lg:pl-52">
    <Navigation />
    <main className="mx-auto max-w-[1320px] space-y-4 px-4 py-4 sm:px-7 lg:py-7">{children}</main>
  </div>;
}

function Dashboard() {
  const params = useSearchParams();
  const [timezone, setTimezone] = useState('');
  const [monthDefault, setMonthDefault] = useState('');
  const selected = params.get('month') || '';
  const month = monthPattern.test(selected) ? selected : monthDefault;
  const [currency, setCurrency] = useState('IDR');
  const [accountState, setAccountState] = useState<{ accounts?: TransactionAccount[]; error?: string }>({});
  const [summaryState, setSummaryState] = useState<{ key?: string; data?: DashboardSummary; error?: string }>({});
  const [revision, setRevision] = useState(0);
  const [chartVisible, setChartVisible] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [budgets, setBudgets] = useState<TransactionBudget[] | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [showBalance, setShowBalance] = useState(false);
  const [debtState, setDebtState] = useState<{ debts?: { current_balance: number; currency?: string; status: string }[]; error?: string }>({});
  const [feedback, setFeedback] = useState('');
  const [pendingReconciliation, setPendingReconciliation] = useState(false);
  const key = month + '/' + currency;
  const summary = summaryState.key === key ? summaryState.data : undefined;
  const summaryError = summaryState.key === key ? summaryState.error : undefined;
  const { accounts, error: accountsError } = accountState;

  useEffect(() => {
    const zone = browserTimezone();
    setTimezone(zone);
    setMonthDefault(calendarDate(new Date(), zone).slice(0, 7));
  }, []);

  const loadAccounts = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await readJSON<{accounts: TransactionAccount[]}>('/api/accounts', signal);
      if (!signal?.aborted) setAccountState(data);
    } catch (error) {
      if (!signal?.aborted) setAccountState({ error: (error as Error).message });
      throw error;
    }
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    void loadAccounts(abort.signal).catch(() => {});
    return () => abort.abort();
  }, [revision, loadAccounts]);

  useEffect(() => {
    if (!month || !timezone) return;
    const abort = new AbortController();
    const query = new URLSearchParams({ month, timezone, currency });
    readJSON<DashboardSummary>('/api/dashboard/summary?' + query, abort.signal)
      .then(data => { if (!abort.signal.aborted) setSummaryState({ key, data }); })
      .catch(error => { if (!abort.signal.aborted) setSummaryState({ key, error: error.message }); });
    return () => abort.abort();
  }, [month, timezone, currency, key, revision]);

  useEffect(() => {
    if (!showBalance) return;
    const abort = new AbortController();
    readJSON<{ debts: { current_balance: number; currency?: string; status: string }[] }>('/api/debts', abort.signal)
      .then(data => { if (!abort.signal.aborted) setDebtState(data); })
      .catch(error => { if (!abort.signal.aborted) setDebtState({ error: error.message }); });
    return () => abort.abort();
  }, [showBalance, revision]);

  async function openForm(event: React.MouseEvent<HTMLButtonElement>) {
    trigger.current = event.currentTarget;
    setFormLoading(true);
    setFormError('');
    try {
      const data = await readJSON<{budgets: TransactionBudget[]}>('/api/budgets?includeSpent=false');
      setBudgets(data.budgets);
    } catch {
      setFormError('Anggaran belum bisa dimuat. Coba buka formulir lagi.');
    } finally {
      setFormLoading(false);
    }
  }

  const amountList = accounts?.map(account => ({ ...account,
    converted: convertKnownRate(account.balance, account.currency, currency, summary?.rates ?? {}) }));
  const balance = amountList && amountList.every(item => item.converted !== null)
    ? amountList.reduce((sum, item) => sum + item.converted!, 0) : null;
  const assets = amountList?.filter(item => !['credit', 'loan'].includes(item.type));
  const obligations = amountList?.filter(item => ['credit', 'loan'].includes(item.type));
  const debtValues = debtState.debts?.filter(debt => debt.status === 'active').map(debt =>
    convertKnownRate(debt.current_balance, debt.currency || 'USD', currency, summary?.rates ?? {}));
  const netWorth = amountList?.every(item => item.converted !== null) && debtValues?.every(value => value !== null)
    ? (assets?.reduce((sum, item) => sum + Math.max(item.converted!, 0), 0) ?? 0)
      - (obligations?.reduce((sum, item) => sum + Math.abs(item.converted!), 0) ?? 0)
      - debtValues.reduce<number>((sum, amount) => sum + amount!, 0)
    : null;
  const dateLabel = month && new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z'));
  const metrics = [
    { label: 'Masuk', value: summary?.totals.income, icon: ArrowDownLeft },
    { label: 'Keluar', value: summary?.totals.expense, icon: ArrowUpRight },
    { label: 'Selisih', value: summary?.totals.net, icon: Scale },
  ];
  const record = (className: string) => accounts && (accounts.length
    ? <Button className={className} isLoading={formLoading} disabled={pendingReconciliation} onClick={openForm}><Plus aria-hidden size={19} />Catat transaksi</Button>
    : <Link className={'action ' + className} href="/accounts?new=1"><Plus aria-hidden size={19} />Tambah rekening pertama</Link>);
  function retry() {
    setSummaryState({});
    setRevision(value => value + 1);
  }

  return <DashboardFrame>
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <h1 className="page-title">Ringkasan</h1>
      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
        <input aria-label="Bulan ringkasan" className="field min-w-0 flex-1 sm:w-48" type="month" value={month} max={monthDefault || undefined}
          onChange={event => { if (monthPattern.test(event.target.value)) window.history.pushState(null, '', '?month=' + event.target.value); }} />
        <select aria-label="Mata uang tampilan" className="field w-auto shrink-0" value={currency} onChange={e => setCurrency(e.target.value)}>
          {SUPPORTED_CURRENCIES.map(item => <option key={item.code}>{item.code}</option>)}
        </select>
        {record('!hidden lg:!inline-flex')}
      </div>
    </header>
    <section aria-labelledby="balance-title" className="relative flex items-center justify-between gap-3 rounded-xl bg-pine px-4 py-3 text-white sm:px-6 sm:py-4">
      <div className="min-w-0">
        <h2 id="balance-title" className="text-base font-bold sm:text-xl">Saldo saat ini</h2>
        <p className="break-words font-serif text-[32px] font-bold leading-tight tabular-nums lg:text-[44px]">
          {accountState.accounts || accountsError ? ledgerMoney(balance, currency) : '…'}
        </p>
        {accountsError ? <p className="text-sm" role="alert">{accountsError} <button onClick={retry} className="underline">Coba lagi</button></p>
          : accounts && balance === null ? <p className="text-sm">Kurs saldo belum tersedia.</p> : null}
        {summary?.rateStatus === 'fallback' && balance !== null && <p className="text-xs text-[#dce8d4]">Perkiraan kurs</p>}
        {!!accounts?.length && <button className="inline-flex min-h-11 items-center gap-1 text-xs text-[#dce8d4] underline-offset-4 hover:underline" onClick={() => setShowBalance(true)}>
          Detail saldo <ArrowRight size={14} aria-hidden />
        </button>}
      </div>
      <BookOpen aria-hidden size={82} strokeWidth={1.05} className="w-12 shrink-0 rotate-[-10deg] text-[#c1d5bb] sm:w-20" />
    </section>
    {record('w-full lg:!hidden')}
    {formError && <p className="error-message" role="alert">{formError}</p>}
    {feedback && <p role="status" className="rounded-lg bg-sage p-3 text-sm">{feedback}</p>}
    {pendingReconciliation && <p role="alert" className="error-message">Hasil simpan belum pasti. <Link href="/transactions" className="font-semibold underline">Periksa riwayat</Link> · <button className="underline" onClick={() => { setPendingReconciliation(false); retry(); }}>Sudah diperiksa</button></p>}
    {summaryError ? <div className="panel" role="alert">{summaryError} {summaryError.startsWith('Sesi') ? <Link className="text-accent underline" href="/auth/login">Masuk kembali</Link> : <Button variant="outline" onClick={retry}>Coba lagi</Button>}</div> :
      <>
        <section className="panel max-sm:!py-3" aria-labelledby="monthly-title" aria-busy={!summary}>
          <h2 id="monthly-title" className="section-title mb-1 sm:mb-3">Ringkasan {dateLabel || 'bulanan'}</h2>
          <dl className="divide-y divide-line sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {metrics.map(({ label, value, icon: Icon }, i) => <div key={label} className={`flex min-w-0 items-center gap-2 py-2 sm:px-3 ${i === 2 ? 'max-sm:hidden' : ''}`}>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${i === 1 ? 'bg-warning text-warning-ink' : 'bg-sage text-accent'}`}><Icon size={17} aria-hidden /></span>
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:block">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="break-words text-right font-serif text-xl font-bold tabular-nums sm:text-left">{summary ? ledgerMoney(value ?? null, currency, i === 2) : '…'}</dd>
              </div>
            </div>)}
          </dl>
          {summary?.unavailable && <p className="text-sm text-muted">Sebagian kurs tidak tersedia. Nominal asli tetap terlihat di riwayat.</p>}
          {summary?.rateStatus === 'fallback' && <p className="mt-1 text-xs text-muted">Konversi memakai perkiraan kurs.</p>}
          <button className="min-h-11 text-sm font-semibold text-accent sm:hidden" aria-expanded={chartVisible} onClick={() => setChartVisible(value => !value)}>
            {chartVisible ? 'Sembunyikan arus kas' : 'Lihat arus kas'}
          </button>
        </section>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className={`panel ${chartVisible ? '' : 'hidden sm:block'}`} aria-labelledby="chart-title">
            <h2 id="chart-title" className="section-title">Arus kas</h2>
            {!summary ? <div className="mt-3 h-44 rounded bg-paper" role="status"><span className="sr-only">Memuat grafik…</span></div>
              : summary.unavailable ? <p className="mt-2 text-muted">Grafik menunggu kurs yang tersedia.</p> : <Cashflow summary={summary} />}
            <p className="mt-2 text-sm text-muted sm:hidden">Selisih {ledgerMoney(summary?.totals.net ?? null, currency, true)}</p>
          </section>
          <section className={`panel max-sm:!py-3 ${summary?.attention ? '!bg-warning text-warning-ink' : ''}`} aria-labelledby="attention-title">
            <h2 id="attention-title" className="section-title flex items-center gap-2"><AlertCircle size={21} aria-hidden />Perlu perhatian</h2>
            {summary?.attention ? <>
              <p className="mt-2 text-sm sm:mt-4">{summary.attention.name} {summary.attention.status === 'exceeded' ? 'melebihi anggaran' : 'tersisa'}</p>
              <p className="font-serif text-3xl font-bold tabular-nums">{ledgerMoney(Math.abs(summary.attention.remaining!), summary.attention.currency)}</p>
              {summary.attention.end_date && <p className="mt-1 text-sm">Sampai {new Date(summary.attention.end_date + 'T00:00:00').toLocaleDateString('id-ID')}</p>}
              <Link className="action mt-2 sm:mt-4" href={'/budgets#anggaran-' + summary.attention.id}>Lihat anggaran <ArrowRight size={16} aria-hidden /></Link>
            </> : <>
              <p className="my-3 text-sm text-muted">{!summary ? 'Memuat anggaran…' : summary.budgetUnavailable ? 'Status anggaran periode ini belum tersedia.' : 'Tidak ada anggaran yang mencapai ambang peringatan.'}</p>
              <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:underline" href="/budgets">Lihat anggaran <ArrowRight className="ml-2" size={16} aria-hidden /></Link>
            </>}
          </section>
        </div>
        <section className="panel" aria-labelledby="recent-title">
          <div className="flex flex-wrap items-center justify-between gap-x-2"><h2 id="recent-title" className="section-title">Transaksi terbaru</h2>
            <Link className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:underline" href={'/transactions?month=' + month}>Lihat semua <ArrowRight size={15} aria-hidden /></Link></div>
          {!summary ? <p className="text-sm text-muted" role="status">Memuat transaksi…</p> : !summary.recent.length
            ? <p className="py-3 text-sm text-muted">Belum ada transaksi pada bulan ini.</p>
            : <>
              <div className="hidden grid-cols-[9rem_minmax(0,1fr)_minmax(0,.6fr)_auto] gap-3 py-2 text-sm font-medium text-muted sm:grid">
                <span>Tanggal</span><span>Keterangan</span><span>Kategori</span><span>Jumlah</span>
              </div>
              <ul className="divide-y divide-line border-t border-line">
              {summary.recent.map(row => <li key={row.id}>
                <Link className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2 hover:bg-paper sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,.6fr)_auto]" href={'/transactions?month=' + month + '&id=' + row.id}>
                  <span className="max-sm:order-3 text-xs text-muted sm:text-sm">{new Date(row.occurred_at).toLocaleDateString('id-ID', { timeZone: timezone, day: 'numeric', month: 'short' })}</span>
                  <span className="break-words text-sm font-medium">{row.description || 'Transaksi'}</span>
                  <span className="hidden break-words text-sm text-muted sm:block">{isTransfer(row) ? 'Transfer' : transactionCategories.find(item => item.value === row.category)?.label || row.category || '—'}</span>
                  <span className={`text-right text-sm font-semibold tabular-nums ${row.amount > 0 ? 'text-accent' : ''}`}>{ledgerMoney(row.amount, row.currency, true)}</span>
                </Link>
              </li>)}
            </ul></>}
        </section>
      </>}
    <div className="flex gap-4 text-sm font-semibold text-accent">
      <Link className="inline-flex min-h-11 items-center hover:underline" href="/insights">Analisis</Link>
      <Link className="inline-flex min-h-11 items-center hover:underline" href="/forecast">Proyeksi</Link>
    </div>
    {budgets && accounts && <TransactionForm accounts={accounts} budgets={budgets} restoreFocus={trigger.current} onClose={() => setBudgets(null)} onSaved={() => {
      setBudgets(null); setFeedback('Transaksi tersimpan.'); retry();
    }} onUncertain={() => setPendingReconciliation(true)} onReconcile={async () => { await loadAccounts(); setRevision(value => value + 1); setPendingReconciliation(true); }} />}
    <Modal isOpen={showBalance} title="Detail saldo" onClose={() => setShowBalance(false)}>
      {[{ label: 'Aset', items: assets }, { label: 'Kewajiban rekening', items: obligations }].map(group => <section key={group.label} className="mb-4">
        <h3 className="section-title">{group.label}</h3>
        <ul className="divide-y divide-line">{group.items?.map(item => <li key={item.id} className="flex justify-between gap-3 py-2">
          <span>{item.name}</span><span className="text-right tabular-nums">{ledgerMoney(item.balance, item.currency)}</span></li>)}</ul>
        {!group.items?.length && <p className="text-muted">Belum ada rekening.</p>}
      </section>)}
      <div className="border-t border-line pt-3">
        <p className="text-sm text-muted">Kekayaan bersih setelah utang</p>
        <p className="font-serif text-xl font-bold tabular-nums">{ledgerMoney(netWorth, currency)}</p>
        {debtState.error && <p role="alert" className="text-sm text-danger">{debtState.error}</p>}
      </div>
      <Link className="inline-flex min-h-11 items-center text-accent underline" href="/debts">Lihat utang dan jadwal cicilan</Link>
    </Modal>
  </DashboardFrame>;
}
