'use client';

import { useEffect, useState } from 'react';
import { createBrowserClient } from '@/lib/db';
import { compareStrategies } from '@/lib/finance/debts';
import type { Debt as DebtModel } from '@/lib/models/debt';
import { Navigation, PlanTabs } from '@/components/Navigation';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { getExchangeRates, convertCurrency, ledgerMoney, SUPPORTED_CURRENCIES } from '@/lib/utils/currency';

interface Debt extends DebtModel {
  id: string;
  name: string;
  type: string;
  description?: string;
  currency?: string;
  principal: number;
  current_balance: number;
  interest_rate: number;
  minimum_payment: number;
  due_day?: number;
}

export default function DebtsPage() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [displayCurrency, setDisplayCurrency] = useState('IDR');

  const [formData, setFormData] = useState({
    name: '',
    type: 'credit_card',
    currency: 'IDR',
    principal_amount: '',
    current_balance: '',
    interest_rate: '',
    minimum_payment: '',
    due_day: '',
    creditor: '',
    notes: '',
  });

  useEffect(() => {
    checkAuth();
    fetchDebts();
    loadExchangeRates();
  }, []);

  async function loadExchangeRates() {
    const rates = await getExchangeRates();
    setExchangeRates(rates);
  }

  async function checkAuth() {
    const supabase = createBrowserClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      window.location.href = '/auth/login';
    }
  }

  async function fetchDebts() {
    setLoadError(false);
    try {
      const res = await fetch('/api/debts?include_closed=true');
      if (res.ok) {
        const data = await res.json();
        setDebts(data.debts || []);
      } else setLoadError(true);
    } catch (error) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  function openModal(debt?: Debt) {
    if (debt) {
      setEditingDebt(debt);
      setFormData({
        name: debt.name || '',
        type: debt.type || 'credit_card',
        currency: debt.currency || 'IDR',
        principal_amount: debt.principal?.toString() || '0',
        current_balance: debt.current_balance?.toString() || '0',
        interest_rate: debt.interest_rate?.toString() || '0',
        minimum_payment: debt.minimum_payment?.toString() || '0',
        due_day: debt.due_day?.toString() || '',
        creditor: '',
        notes: debt.description || '',
      });
    } else {
      setEditingDebt(null);
      setFormData({
        name: '',
        type: 'credit_card',
        currency: 'IDR',
        principal_amount: '',
        current_balance: '',
        interest_rate: '',
        minimum_payment: '',
        due_day: '',
        creditor: '',
        notes: '',
      });
    }
    setIsModalOpen(true);
  }

  function openPaymentModal(debt: Debt) {
    setSelectedDebt(debt);
    setPaymentAmount('');
    setIsPaymentModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    const principalValue = parseFloat(formData.principal_amount);
    const balanceValue = parseFloat(formData.current_balance);
    const rateValue = parseFloat(formData.interest_rate);
    const paymentValue = parseFloat(formData.minimum_payment);
    
    if (isNaN(principalValue) || principalValue <= 0) {
      alert('Masukkan pokok awal yang valid.');
      return;
    }
    
    if (isNaN(balanceValue) || balanceValue < 0) {
      alert('Masukkan saldo yang valid.');
      return;
    }

    const dueDayValue = formData.due_day ? parseInt(formData.due_day, 10) : undefined;
    if (dueDayValue !== undefined && (isNaN(dueDayValue) || dueDayValue < 1 || dueDayValue > 31)) {
      alert('Due day must be between 1 and 31');
      return;
    }

    const payload = {
      name: formData.name,
      type: formData.type,
      description: [formData.creditor, formData.notes].filter(Boolean).join(' - ') || undefined,
      currency: formData.currency,
      principal: principalValue,
      current_balance: balanceValue,
      interest_rate: rateValue,
      interest_type: 'simple' as const,
      minimum_payment: paymentValue,
      due_day: dueDayValue,
    };

    try {
      if (editingDebt) {
        const res = await fetch(`/api/debts/${editingDebt.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        
        if (res.ok) {
          await fetchDebts();
          setIsModalOpen(false);
        } else {
          const errorData = await res.json();
          alert(`Utang belum bisa diubah.: ${errorData.error || 'Terjadi kesalahan'}`);
        }
      } else {
        const res = await fetch('/api/debts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        
        if (res.ok) {
          await fetchDebts();
          setIsModalOpen(false);
        } else {
          const errorData = await res.json();
          alert(`Utang belum bisa ditambahkan.: ${errorData.error || 'Terjadi kesalahan'}`);
        }
      }
    } catch (error) {
      console.error('Error saving debt:', error);
      alert('Terjadi kesalahan. Coba lagi.');
    }
  }

  async function handlePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDebt) return;

    try {
      const newBalance = Math.max(0, selectedDebt.current_balance - parseFloat(paymentAmount));
      const newStatus = newBalance === 0 ? 'paid_off' : 'active';
      
      const res = await fetch(`/api/debts/${selectedDebt.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          current_balance: newBalance,
          status: newStatus 
        }),
      });
      
      if (res.ok) {
        await fetchDebts();
        setIsPaymentModalOpen(false);
      }
    } catch (error) {
      console.error('Error recording payment:', error);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus utang ini?')) return;
    
    try {
      const res = await fetch(`/api/debts/${id}`, {
        method: 'DELETE',
      });
      
      if (res.ok) {
        await fetchDebts();
      }
    } catch (error) {
      console.error('Error deleting debt:', error);
    }
  }

  const debtTypes = [
    { value: 'credit_card', label: 'Kartu kredit' },
    { value: 'personal_loan', label: 'Pinjaman pribadi' },
    { value: 'student_loan', label: 'Pinjaman pendidikan' },
    { value: 'mortgage', label: 'KPR' },
    { value: 'auto_loan', label: 'Kredit kendaraan' },
    { value: 'medical', label: 'Biaya kesehatan' },
    { value: 'other', label: 'Lainnya' },
  ];

  const activeDebts = debts.filter(d => d.status === 'active');
  const today = new Date();
  const schedule = activeDebts.flatMap(debt => {
    if (!debt.due_day) return [];
    const dueDay = debt.due_day;
    const deadline = (offset: number) => {
      const monthStart = new Date(today.getFullYear(), today.getMonth() + offset, 1);
      const lastDay = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0).getDate();
      return new Date(monthStart.getFullYear(), monthStart.getMonth(), Math.min(dueDay, lastDay));
    };
    const dayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const due = deadline(0) < dayStart ? deadline(1) : deadline(0);
    const daysLeft = Math.round((due.getTime() - dayStart.getTime()) / 86400000);
    return [{ debt, due, daysLeft, minimum: Math.min(debt.current_balance, debt.minimum_payment) }];
  }).sort((a, b) => a.due.getTime() - b.due.getTime());
  const paidOffDebts = debts.filter(d => d.status === 'paid_off');
  
  const totalDebt = activeDebts.reduce(
    (sum, d) =>
      sum + convertCurrency(d.current_balance, d.currency || 'USD', displayCurrency, exchangeRates),
    0
  );
  const totalPrincipal = activeDebts.reduce((sum, d) => sum + d.principal, 0);
  const avgInterestRate = activeDebts.length > 0 
    ? activeDebts.reduce((sum, d) => sum + d.interest_rate, 0) / activeDebts.length 
    : 0;

  if (loading) {
    return (
      <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
        <Navigation />
        <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>
            <p className="text-muted">Memuat utang…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loadError && <p role="alert" className="error-message mb-4">Data utang belum bisa dimuat. <button className="underline" onClick={fetchDebts}>Coba lagi</button></p>}
        <PlanTabs />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">Utang</h1>
            <p className="text-muted mt-1">Lihat saldo terutang dan catat pembayaran.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value)}
              options={SUPPORTED_CURRENCIES.map(c => ({ value: c.code, label: `${c.symbol} ${c.code}` }))}
            />
            <Button onClick={() => openModal()} variant="primary">
              + Tambah utang
            </Button>
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Total utang</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-danger">
                  {ledgerMoney(totalDebt, displayCurrency)}
                </p>
              </div>

            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Utang aktif</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-orange-600">{activeDebts.length}</p>
              </div>

            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Rata-rata bunga</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-accent">{avgInterestRate.toFixed(2)}%</p>
              </div>

            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Lunas</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-accent">{paidOffDebts.length}</p>
              </div>

            </div>
          </Card>
        </div>

        {/* Active Debts */}
        <div className="mb-8">
        {!!schedule.length && !loadError && <section className="panel mb-6">
          <h2 className="section-title mb-2">Jadwal cicilan</h2>
          <ul className="divide-y divide-line">
            {schedule.map(({ debt, due, daysLeft, minimum }) => <li key={debt.id}
              className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
              <span className="break-words font-medium">{debt.name}</span>
              <span className="text-sm text-muted">{due.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                {' · '}{daysLeft ? daysLeft + ' hari lagi' : 'Hari ini'}</span>
              <div className="text-right tabular-nums">
                <p className="font-semibold">{ledgerMoney(minimum, debt.currency || 'USD')}</p>
                <p className="text-xs text-muted">Siapkan {ledgerMoney(Math.ceil(minimum / Math.max(daysLeft, 1)), debt.currency || 'USD')}/hari</p>
              </div>
            </li>)}
          </ul>
        </section>}
        {!loadError && activeDebts.length > 1 && <section className="panel mb-6">
          <h2 className="section-title mb-2">Strategi pelunasan</h2>
          {new Set(activeDebts.map(debt => debt.currency || 'USD')).size !== 1
            ? <p className="text-sm text-muted">Perbandingan tersedia untuk utang dengan satu mata uang.</p>
            : (() => {
                const result = compareStrategies(activeDebts, 0);
                return <dl className="grid gap-3 sm:grid-cols-2">
                  {[{ label: 'Saldo terkecil dulu', result: result.snowball }, { label: 'Bunga tertinggi dulu', result: result.avalanche }].map(plan => <div key={plan.label}>
                    <dt className="font-medium">{plan.label}</dt>
                    <dd className="text-sm text-muted">{plan.result.schedule.at(-1)?.debts.some(debt => debt.balance > 0)
                      ? 'Cicilan belum cukup untuk melunasi seluruh utang.'
                      : plan.result.months_to_payoff + ' bulan · Bunga ' + ledgerMoney(plan.result.total_interest_paid, activeDebts[0].currency || 'USD')}</dd>
                  </div>)}
                </dl>;
              })()}
        </section>}
          <h2 className="text-2xl font-serif font-bold tabular-nums text-muted mb-4">Utang aktif</h2>
          {activeDebts.length === 0 ? (
            <Card>
              <div className="text-center py-12 text-muted">
                <p className="mb-4">Tidak ada utang aktif</p>
                <p className="text-sm">Utang aktif akan muncul di sini.</p>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeDebts.map((debt) => {
                const srcCurrency = debt.currency || 'USD';
                const convertedBalance = convertCurrency(debt.current_balance, srcCurrency, displayCurrency, exchangeRates);
                const convertedPrincipal = convertCurrency(debt.principal, srcCurrency, displayCurrency, exchangeRates);
                const convertedMinPayment = convertCurrency(debt.minimum_payment, srcCurrency, displayCurrency, exchangeRates);
                const percentage = debt.principal > 0
                  ? ((debt.principal - debt.current_balance) / debt.principal) * 100
                  : 0;
                const monthsToPayOff = debt.minimum_payment > 0 
                  ? Math.ceil(debt.current_balance / debt.minimum_payment)
                  : 0;
                
                return (
                  <Card key={debt.id} hover>
                    <div className="mb-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="text-lg font-semibold text-ink">{debt.name}</h3>
                          <Badge variant="danger" size="sm" className="mt-1">{(debt.type || 'debt').replace('_', ' ')}</Badge>
                        </div>
                        <Badge variant="warning">{debt.interest_rate}% per tahun</Badge>
                      </div>
                      {debt.description && (
                        <p className="text-sm text-muted">{debt.description}</p>
                      )}
                    </div>

                    <div className="mb-4 space-y-3">
                      <div>
                        <p className="text-sm text-muted mb-1">Saldo saat ini</p>
                        <p className="text-2xl font-serif font-bold tabular-nums text-danger">
                          {ledgerMoney(convertedBalance, displayCurrency)}
                        </p>
                      </div>

                      <div className="flex justify-between text-sm">
                        <span className="text-muted">Pokok awal</span>
                        <span className="font-semibold">{ledgerMoney(convertedPrincipal, displayCurrency)}</span>
                      </div>

                      <div className="w-full bg-line rounded-full h-2">
                        <div 
                          className="h-2 rounded-full bg-pine transition-all"
                          style={{ width: `${Math.max(percentage, 0)}%` }}
                        />
                      </div>
                      <p className="text-xs text-muted">
                        {percentage.toFixed(0)}% terbayar
                      </p>

                      <div className="pt-2 border-t border-line">
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-muted">Pembayaran minimum</span>
                          <span className="font-semibold">{ledgerMoney(convertedMinPayment, displayCurrency)}</span>
                        </div>
                        {debt.due_day && (
                          <div className="flex justify-between text-sm">
                            <span className="text-muted">Jatuh tempo</span>
                            <span className="font-semibold">Setiap tgl {debt.due_day}</span>
                          </div>
                        )}
                        {monthsToPayOff > 0 && (
                          <p className="text-xs text-muted mt-1">
                            ~{monthsToPayOff} bulan dengan cicilan minimum
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        onClick={() => openPaymentModal(debt)}
                        variant="success"
                        size="sm"
                      >
                        Catat pembayaran
                      </Button>
                      <Button
                        onClick={() => openModal(debt)}
                        variant="outline"
                        size="sm"
                      >
                        Ubah
                      </Button>
                    </div>
                    <Button
                      onClick={() => handleDelete(debt.id)}
                      variant="danger"
                      size="sm"
                      className="w-full mt-2"
                    >
                      Hapus
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Paid Off Debts */}
        {paidOffDebts.length > 0 && (
          <div>
            <h2 className="text-2xl font-serif font-bold tabular-nums text-muted mb-4">Utang lunas</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paidOffDebts.map((debt) => {
                const convertedPrincipal = convertCurrency(debt.principal ?? 0, debt.currency || 'USD', displayCurrency, exchangeRates);
                return (
                  <Card key={debt.id} className="opacity-75">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-ink">{debt.name}</h3>
                        <Badge variant="success" size="sm" className="mt-1">Lunas</Badge>
                      </div>
                    </div>
                    <p className="text-muted mb-4">
                      Pokok awal: {ledgerMoney(convertedPrincipal, displayCurrency)}
                    </p>
                    <Button
                      onClick={() => handleDelete(debt.id)}
                      variant="danger"
                      size="sm"
                      className="w-full"
                    >
                      Hapus
                    </Button>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Debt Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingDebt ? 'Ubah utang' : 'Tambah utang'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nama utang"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            placeholder="Misalnya, kartu kredit bank"
          />

          <Select
            label="Jenis utang"
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            options={debtTypes}
            required
          />

          <Select
            label="Mata uang"
            value={formData.currency}
            onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
            options={SUPPORTED_CURRENCIES.map(c => ({ value: c.code, label: `${c.symbol} ${c.code}` }))}
            required
          />

          <Input
            label="Pokok awal"
            type="number"
            step="0.01"
            value={formData.principal_amount}
            onChange={(e) => setFormData({ ...formData, principal_amount: e.target.value })}
            required
            placeholder="0.00"
          />

          <Input
            label="Saldo saat ini"
            type="number"
            step="0.01"
            value={formData.current_balance}
            onChange={(e) => setFormData({ ...formData, current_balance: e.target.value })}
            required
            placeholder="0.00"
          />

          <Input
            label="Suku bunga (%)"
            type="number"
            step="0.01"
            value={formData.interest_rate}
            onChange={(e) => setFormData({ ...formData, interest_rate: e.target.value })}
            required
            placeholder="0.00"
          />

          <Input
            label="Pembayaran minimum"
            type="number"
            step="0.01"
            value={formData.minimum_payment}
            onChange={(e) => setFormData({ ...formData, minimum_payment: e.target.value })}
            required
            placeholder="0.00"
          />

          <Input
            label="Tanggal jatuh tempo (1–31, opsional)"
            type="number"
            min={1}
            max={31}
            value={formData.due_day}
            onChange={(e) => setFormData({ ...formData, due_day: e.target.value })}
            placeholder="Misalnya, 27"
          />

          <Input
            label="Kreditur (opsional)"
            value={formData.creditor}
            onChange={(e) => setFormData({ ...formData, creditor: e.target.value })}
            placeholder="Misalnya, Bank Mandiri"
          />

          <div>
            <label className="block text-sm font-medium text-muted mb-1">
              Catatan (opsional)
            </label>
            <textarea
              className="w-full px-3 py-2 border border-field rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              rows={3}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Tulis catatan…"
            />
          </div>

          <div className="flex space-x-3 pt-4">
            <Button type="submit" variant="primary" className="flex-1">
              {editingDebt ? 'Simpan utang' : 'Tambah utang'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setIsModalOpen(false)}
            >
              Batal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Payment Modal */}
      <Modal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        title={`Catat pembayaran untuk ${selectedDebt?.name}`}
        size="sm"
      >
        <form onSubmit={handlePayment} className="space-y-4">
          <div className="bg-danger-surface p-4 rounded-lg mb-4">
            <p className="text-sm text-muted mb-1">Saldo saat ini</p>
            <p className="text-2xl font-serif font-bold tabular-nums text-danger">
              {ledgerMoney(
                convertCurrency(selectedDebt?.current_balance ?? 0, selectedDebt?.currency || 'USD', displayCurrency, exchangeRates),
                displayCurrency
              )}
            </p>
            <p className="text-xs text-muted mt-1">
              Pembayaran minimum: {ledgerMoney(
                convertCurrency(selectedDebt?.minimum_payment ?? 0, selectedDebt?.currency || 'USD', displayCurrency, exchangeRates),
                displayCurrency
              )}
            </p>
          </div>

          <Input
            label="Jumlah pembayaran"
            type="number"
            step="0.01"
            value={paymentAmount}
            onChange={(e) => setPaymentAmount(e.target.value)}
            required
            placeholder="0.00"
            autoFocus
          />

          <div className="flex space-x-3 pt-4">
            <Button type="submit" variant="success" className="flex-1">
              Simpan pembayaran
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setIsPaymentModalOpen(false)}
            >
              Batal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
