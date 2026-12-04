'use client';

import { useEffect, useState } from 'react';
import { createBrowserClient } from '@/lib/db';
import { Navigation, PlanTabs } from '@/components/Navigation';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { browserTimezone, calendarDate } from '@/lib/utils/period';
import { BarChartComponent } from '@/components/charts/Charts';
import { getExchangeRates, convertKnownRate, ledgerMoney, SUPPORTED_CURRENCIES } from '@/lib/utils/currency';

interface Budget {
  id: string;
  name: string;
  total_amount: number;
  currency?: string;
  period: string;
  start_date: string;
  end_date?: string;
  spent?: number | null;
  remaining?: number | null;
  carry_over?: boolean;
  status?: 'on_track' | 'warning' | 'exceeded' | null;
  alert_threshold?: number;
}

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [displayCurrency, setDisplayCurrency] = useState('IDR');
  const [formData, setFormData] = useState({
    category: '',
    amount: '',
    currency: 'IDR',
    period: 'monthly',
    start_date: calendarDate(new Date(), browserTimezone()),
    end_date: '',
    alert_threshold: '80',
  });

  useEffect(() => {
    checkAuth();
    fetchBudgets();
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

  async function fetchBudgets() {
    setLoadError(false);
    try {
      const res = await fetch('/api/budgets?status=true&timezone=' + encodeURIComponent(browserTimezone()));
      if (res.ok) {
        const data = await res.json();
        setBudgets(data.budgets || []);
        requestAnimationFrame(() => { if (window.location.hash.startsWith('#anggaran-')) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'nearest' }); });
      } else setLoadError(true);
    } catch (error) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  function openModal(budget?: Budget) {
    if (budget) {
      setEditingBudget(budget);
      setFormData({
        category: budget.name || '',
        amount: budget.total_amount?.toString() || '0',
        currency: budget.currency || 'USD',
        period: budget.period || 'monthly',
        start_date: budget.start_date?.split('T')[0] || calendarDate(new Date(), browserTimezone()),
        end_date: budget.end_date ? budget.end_date.split('T')[0] : '',
        alert_threshold: String((budget.alert_threshold ?? .8) * 100),
      });
    } else {
      setEditingBudget(null);
      setFormData({
        category: '',
        amount: '',
        currency: 'IDR',
        period: 'monthly',
        start_date: calendarDate(new Date(), browserTimezone()),
        end_date: '',
        alert_threshold: '80',
      });
    }
    setIsModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    const amountValue = parseFloat(formData.amount);
    const thresholdValue = parseFloat(formData.alert_threshold) / 100;
    
    if (isNaN(amountValue) || amountValue <= 0) {
      alert('Masukkan batas anggaran yang valid.');
      return;
    }

    const payload = {
      name: formData.category,
      total_amount: amountValue,
      currency: formData.currency,
      period: formData.period as 'monthly' | 'yearly' | 'weekly' | 'custom',
      start_date: formData.start_date,
      end_date: formData.end_date || null,
      alert_threshold: thresholdValue,
      carry_over: editingBudget?.carry_over ?? true,
    };

    try {
      if (editingBudget) {
        const res = await fetch(`/api/budgets/${editingBudget.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        
        if (res.ok) {
          await fetchBudgets();
          setIsModalOpen(false);
        } else {
          const errorData = await res.json();
          alert(`Anggaran belum bisa diubah.: ${errorData.error || 'Unknown error'}`);
        }
      } else {
        const res = await fetch('/api/budgets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        
        if (res.ok) {
          await fetchBudgets();
          setIsModalOpen(false);
        } else {
          const errorData = await res.json();
          alert(`Anggaran belum bisa dibuat.: ${errorData.error || 'Unknown error'}`);
        }
      }
    } catch (error) {
      console.error('Error saving budget:', error);
      alert('Terjadi kesalahan. Coba lagi.');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus anggaran ini?')) return;
    
    try {
      const res = await fetch(`/api/budgets/${id}`, {
        method: 'DELETE',
      });
      
      if (res.ok) {
        await fetchBudgets();
      }
    } catch (error) {
      console.error('Error deleting budget:', error);
    }
  }

  const chartData = budgets.flatMap(budget => {
    const value = convertKnownRate(budget.total_amount, budget.currency || 'USD', displayCurrency, exchangeRates);
    const spent = budget.spent == null ? null : convertKnownRate(budget.spent, budget.currency || 'USD', displayCurrency, exchangeRates);
    return value === null || spent === null ? [] : [{ name: budget.name, value, spent }];
  });
  const periods = [
    { value: 'weekly', label: 'Mingguan' }, { value: 'monthly', label: 'Bulanan' },
    { value: 'yearly', label: 'Tahunan' }, { value: 'custom', label: 'Khusus' },
  ];

  if (loading) {
    return (
      <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
        <Navigation />
        <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>
            <p className="text-muted">Memuat anggaran…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <PlanTabs />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">Anggaran</h1>
            <p className="text-muted mt-1">Pantau pengeluaran terhadap batas anggaran.</p>
          </div>
          <div className="flex items-center gap-4">
            <Select
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value)}
              options={SUPPORTED_CURRENCIES.map(c => ({ value: c.code, label: `${c.symbol} ${c.code}` }))}
            />
            <Button onClick={() => openModal()} variant="primary">
              + Tambah anggaran
            </Button>
          </div>
        </div>

        {/* Chart */}
        {budgets.length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Ikhtisar anggaran</CardTitle>
            </CardHeader>
            <BarChartComponent 
              data={chartData} 
              dataKey="spent" 
              title=""
              color="var(--accent)"
              height={300}
            />
          </Card>
        )}

        {/* Budget Cards */}
        {loadError ? <p className="error-message" role="alert">Anggaran belum bisa dimuat. <button className="underline" onClick={fetchBudgets}>Coba lagi</button></p> : budgets.length === 0 ? (
          <Card>
            <div className="text-center py-12 text-muted">
              <p className="mb-4">Belum ada anggaran</p>
              <Button onClick={() => openModal()} variant="primary">
                Buat anggaran pertama
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid gap-3">
            {budgets.map((budget) => {
              const available = budget.spent != null;
              const spent = budget.spent ?? 0;
              const currency = budget.currency || 'USD';
              const percentage = budget.total_amount > 0 ? (spent / budget.total_amount) * 100 : 0;
              const exceeded = budget.status === 'exceeded';
              const warning = budget.status === 'warning';

              return (
                <article key={budget.id} id={'anggaran-' + budget.id}
                  className="panel grid scroll-mt-4 gap-4 target:border-accent sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <h3 className="section-title break-words">{budget.name}</h3>
                    <p className="mt-1 text-xs text-muted">{budget.start_date} – {budget.end_date || 'Berjalan'}</p>
                    <p className="text-xs text-muted">{periods.find(item => item.value === budget.period)?.label} · Ambang {Math.round((budget.alert_threshold ?? .8) * 100)}%</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-muted">Terpakai</p>
                    <p className="break-words text-right text-sm font-semibold tabular-nums">{available ? ledgerMoney(spent, currency) : '—'} / {ledgerMoney(budget.total_amount, currency)}</p>
                    {available && <div role="progressbar" aria-label="Anggaran terpakai" aria-valuemin={0} aria-valuemax={100}
                      aria-valuenow={Math.min(percentage, 100)} aria-valuetext={percentage.toFixed(0) + '%'}
                      className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                      <div className={'h-full ' + (exceeded ? 'bg-danger' : warning ? 'bg-warning-ink' : 'bg-pine')} style={{ width: Math.min(percentage, 100) + '%' }} />
                    </div>}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-muted">{exceeded ? 'Melebihi batas' : 'Tersisa'}</p>
                    <p className="break-words text-right font-serif text-lg font-bold tabular-nums">{available ? ledgerMoney(Math.abs(budget.remaining ?? budget.total_amount - spent), currency) : '—'}</p>
                    {exceeded || warning ? <Badge variant={exceeded ? 'danger' : 'warning'}>{exceeded ? 'Terlampaui' : 'Mendekati batas'}</Badge> :
                      !available && <p className="text-xs text-muted">Kurs belum tersedia</p>}
                  </div>

                  <div className="flex space-x-2">
                    <Button
                      onClick={() => openModal(budget)}
                      variant="outline"
                      size="sm"
                      className="flex-1"
                    >
                      Ubah
                    </Button>
                    <Button
                      onClick={() => handleDelete(budget.id)}
                      variant="danger"
                      size="sm"
                      className="flex-1"
                    >
                      Hapus
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingBudget ? 'Ubah anggaran' : 'Buat anggaran'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Nama anggaran" value={formData.category} maxLength={200} required
            onChange={e => setFormData({ ...formData, category: e.target.value })} />
          <Input
            label="Batas anggaran"
            type="number"
            step="0.01"
            value={formData.amount}
            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
            required
            placeholder="0.00"
          />

          <Select
            label="Mata uang"
            value={formData.currency}
            onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
            options={SUPPORTED_CURRENCIES.map(c => ({ value: c.code, label: `${c.symbol} ${c.name}` }))}
            required
          />

          <Select
            label="Periode"
            value={formData.period}
            onChange={(e) => setFormData({ ...formData, period: e.target.value })}
            options={periods}
            required
          />

          <Input
            label="Tanggal mulai"
            type="date"
            value={formData.start_date}
            onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
            required
          />

          <Input
            label="Tanggal akhir (opsional)"
            type="date"
            value={formData.end_date}
            onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
            helperText="Leave empty for ongoing budget"
          />

          <Input
            label="Ambang peringatan (%)"
            type="number"
            min="1"
            max="100"
            value={formData.alert_threshold}
            onChange={(e) => setFormData({ ...formData, alert_threshold: e.target.value })}
            helperText="Get notified when spending reaches this percentage"
          />

          <div className="flex space-x-3 pt-4">
            <Button type="submit" variant="primary" className="flex-1">
              {editingBudget ? 'Simpan anggaran' : 'Buat anggaran'}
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
    </div>
  );
}
