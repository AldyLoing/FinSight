'use client';

import { useEffect, useState } from 'react';
import { createBrowserClient } from '@/lib/db';
import { Navigation, PlanTabs } from '@/components/Navigation';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { getExchangeRates, convertCurrency, ledgerMoney, SUPPORTED_CURRENCIES } from '@/lib/utils/currency';

interface Goal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date?: string;
  status: string;
  category?: string;
  notes?: string;
  created_at: string;
}

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [contributeAmount, setContributeAmount] = useState('');
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [displayCurrency, setDisplayCurrency] = useState('USD');
  
  const [formData, setFormData] = useState({
    name: '',
    target_amount: '',
    current_amount: '0',
    target_date: '',
    category: '',
    notes: '',
  });

  useEffect(() => {
    checkAuth();
    fetchGoals();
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

  async function fetchGoals() {
    setLoadError(false);
    try {
      const res = await fetch('/api/goals');
      if (res.ok) {
        const data = await res.json();
        setGoals(data.goals || []);
      } else setLoadError(true);
    } catch (error) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  function openModal(goal?: Goal) {
    if (goal) {
      setEditingGoal(goal);
      setFormData({
        name: goal.name || '',
        target_amount: goal.target_amount?.toString() || '0',
        current_amount: goal.current_amount?.toString() || '0',
        target_date: goal.target_date ? goal.target_date.split('T')[0] : '',
        category: goal.category || '',
        notes: goal.notes || '',
      });
    } else {
      setEditingGoal(null);
      setFormData({
        name: '',
        target_amount: '',
        current_amount: '0',
        target_date: '',
        category: '',
        notes: '',
      });
    }
    setIsModalOpen(true);
  }

  function openContributeModal(goal: Goal) {
    setSelectedGoal(goal);
    setContributeAmount('');
    setIsContributeModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    const targetAmount = parseFloat(formData.target_amount);
    const currentAmount = parseFloat(formData.current_amount);
    
    if (isNaN(targetAmount) || targetAmount <= 0) {
      alert('Masukkan nominal target yang valid.');
      return;
    }
    
    if (isNaN(currentAmount) || currentAmount < 0) {
      alert('Masukkan dana terkumpul yang valid.');
      return;
    }

    const payload = {
      name: formData.name,
      description: formData.notes,
      target_amount: targetAmount,
      current_amount: currentAmount,
      target_date: formData.target_date || undefined,
      monthly_contribution: 0,
    };

    try {
      if (editingGoal) {
        const res = await fetch(`/api/goals/${editingGoal.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        
        if (res.ok) {
          await fetchGoals();
          setIsModalOpen(false);
        } else {
          const errorData = await res.json();
          alert(`Target belum bisa diubah.: ${errorData.error || 'Terjadi kesalahan'}`);
        }
      } else {
        const res = await fetch('/api/goals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        
        if (res.ok) {
          await fetchGoals();
          setIsModalOpen(false);
        } else {
          const errorData = await res.json();
          alert(`Target belum bisa dibuat.: ${errorData.error || 'Terjadi kesalahan'}`);
        }
      }
    } catch (error) {
      console.error('Error saving goal:', error);
      alert('Terjadi kesalahan. Coba lagi.');
    }
  }

  async function handleContribute(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGoal) return;

    try {
      const newAmount = selectedGoal.current_amount + parseFloat(contributeAmount);
      const res = await fetch(`/api/goals/${selectedGoal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ current_amount: newAmount }),
      });
      
      if (res.ok) {
        await fetchGoals();
        setIsContributeModalOpen(false);
      }
    } catch (error) {
      console.error('Error contributing to goal:', error);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus target ini?')) return;
    
    try {
      const res = await fetch(`/api/goals/${id}`, {
        method: 'DELETE',
      });
      
      if (res.ok) {
        await fetchGoals();
      }
    } catch (error) {
      console.error('Error deleting goal:', error);
    }
  }

  async function toggleStatus(goal: Goal) {
    const newStatus = goal.status === 'active' ? 'completed' : 'active';
    try {
      const res = await fetch(`/api/goals/${goal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      
      if (res.ok) {
        await fetchGoals();
      }
    } catch (error) {
      console.error('Error updating goal status:', error);
    }
  }

  const categories = ['Emergency Fund', 'Vacation', 'House', 'Car', 'Education', 'Retirement', 'Investment', 'Other'];

  const activeGoals = goals.filter(g => g.status === 'active');
  const completedGoals = goals.filter(g => g.status === 'completed');

  if (loading) {
    return (
      <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
        <Navigation />
        <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>
            <p className="text-muted">Memuat target…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loadError && <p role="alert" className="error-message mb-4">Data target belum bisa dimuat. <button className="underline" onClick={fetchGoals}>Coba lagi</button></p>}
        <PlanTabs />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">Target</h1>
            <p className="text-muted mt-1">Pantau kemajuan tabungan untuk tiap target.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value)}
              options={SUPPORTED_CURRENCIES.map(c => ({ value: c.code, label: `${c.symbol} ${c.code}` }))}
            />
            <Button onClick={() => openModal()} variant="primary">
              + Tambah target
            </Button>
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Target aktif</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-accent">{activeGoals.length}</p>
              </div>

            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Target tercapai</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-accent">{completedGoals.length}</p>
              </div>

            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Kemajuan keseluruhan</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-accent">
                  {goals.length > 0 
                    ? Math.round((goals.reduce((sum, g) => {
                        const current = g.current_amount ?? 0;
                        const target = g.target_amount ?? 1;
                        return sum + (current / target);
                      }, 0) / goals.length) * 100)
                    : 0}%
                </p>
              </div>

            </div>
          </Card>
        </div>

        {/* Active Goals */}
        <div className="mb-8">
          <h2 className="text-2xl font-serif font-bold tabular-nums text-muted mb-4">Target aktif</h2>
          {activeGoals.length === 0 ? (
            <Card>
              <div className="text-center py-12 text-muted">
                <p className="mb-4">Belum ada target aktif</p>
                <Button onClick={() => openModal()} variant="primary">
                  Buat target pertama
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeGoals.map((goal) => {
                const convertedCurrent = convertCurrency(goal.current_amount, 'USD', displayCurrency, exchangeRates);
                const convertedTarget = convertCurrency(goal.target_amount, 'USD', displayCurrency, exchangeRates);
                const percentage = (goal.current_amount / goal.target_amount) * 100;
                const remaining = convertedTarget - convertedCurrent;
                const daysLeft = goal.target_date 
                  ? Math.ceil((new Date(goal.target_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
                  : null;
                
                return (
                  <Card key={goal.id} hover>
                    <div className="mb-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="text-lg font-semibold text-ink">{goal.name}</h3>
                          {goal.category && (
                            <Badge variant="info" size="sm" className="mt-1">{goal.category}</Badge>
                          )}
                        </div>
                        <Badge variant={percentage >= 100 ? 'success' : 'default'}>
                          {percentage.toFixed(0)}%
                        </Badge>
                      </div>
                    </div>

                    <div className="mb-4">
                      <div className="flex justify-between text-sm mb-2">
                        <span className="text-muted">Kemajuan</span>
                        <span className="font-semibold">
                          {ledgerMoney(convertedCurrent, displayCurrency)} / {ledgerMoney(convertedTarget, displayCurrency)}
                        </span>
                      </div>
                      <div className="w-full bg-line rounded-full h-3">
                        <div 
                          className={`h-3 rounded-full transition-all ${
                            percentage >= 100 ? 'bg-pine' :
                            percentage >= 75 ? 'bg-pine' :
                            percentage >= 50 ? 'bg-warning-ink' :
                            'bg-danger'
                          }`}
                          style={{ width: `${Math.min(percentage, 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="mb-4 space-y-2 text-sm text-muted">
                      <p>Tersisa: {ledgerMoney(remaining, displayCurrency)}</p>
                      {goal.target_date && (
                        <p className={daysLeft && daysLeft < 30 ? 'text-danger font-medium' : ''}>
                          {daysLeft && daysLeft > 0 
                            ? `${daysLeft} days left` 
                            : daysLeft === 0 
                            ? 'Due today!' 
                            : 'Overdue'}
                        </p>
                      )}
                      {goal.notes && (
                        <p className="text-xs italic">{goal.notes}</p>
                      )}
                    </div>

                    {percentage >= 100 && (
                      <div className="mb-4 p-3 bg-sage border border-line rounded-lg">
                        <p className="text-sm text-accent font-medium">
                          Target tercapai. Tandai sebagai selesai?
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        onClick={() => openContributeModal(goal)}
                        variant="primary"
                        size="sm"
                      >
                        + Tambah dana
                      </Button>
                      <Button
                        onClick={() => toggleStatus(goal)}
                        variant="success"
                        size="sm"
                      >
                        Selesaikan
                      </Button>
                      <Button
                        onClick={() => openModal(goal)}
                        variant="outline"
                        size="sm"
                      >
                        Ubah
                      </Button>
                      <Button
                        onClick={() => handleDelete(goal.id)}
                        variant="danger"
                        size="sm"
                      >
                        Hapus
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Completed Goals */}
        {completedGoals.length > 0 && (
          <div>
            <h2 className="text-2xl font-serif font-bold tabular-nums text-muted mb-4">Target tercapai</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {completedGoals.map((goal) => {
                const convertedTarget = convertCurrency(goal.target_amount ?? 0, 'USD', displayCurrency, exchangeRates);
                return (
                  <Card key={goal.id} className="opacity-75">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-ink">{goal.name}</h3>
                      <Badge variant="success">Tercapai</Badge>
                    </div>
                    <p className="text-muted mb-4">
                      Target: {ledgerMoney(convertedTarget, displayCurrency)}
                    </p>
                    <div className="flex space-x-2">
                      <Button
                        onClick={() => toggleStatus(goal)}
                        variant="outline"
                        size="sm"
                        className="flex-1"
                      >
                        Aktifkan kembali
                      </Button>
                      <Button
                        onClick={() => handleDelete(goal.id)}
                        variant="danger"
                        size="sm"
                      >
                        Hapus
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Goal Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingGoal ? 'Ubah target' : 'Buat target'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nama target"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            placeholder="Misalnya, dana darurat"
          />

          <Input
            label="Nominal target"
            type="number"
            step="0.01"
            value={formData.target_amount}
            onChange={(e) => setFormData({ ...formData, target_amount: e.target.value })}
            required
            placeholder="0.00"
          />

          <Input
            label="Dana terkumpul"
            type="number"
            step="0.01"
            value={formData.current_amount}
            onChange={(e) => setFormData({ ...formData, current_amount: e.target.value })}
            required
            placeholder="0.00"
          />

          <Input
            label="Tanggal target (opsional)"
            type="date"
            value={formData.target_date}
            onChange={(e) => setFormData({ ...formData, target_date: e.target.value })}
          />

          <Select
            label="Kategori (opsional)"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            options={[
              { value: '', label: 'Pilih kategori' },
              ...categories.map(cat => ({ value: cat, label: cat }))
            ]}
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
              placeholder="Tulis alasan Anda…"
            />
          </div>

          <div className="flex space-x-3 pt-4">
            <Button type="submit" variant="primary" className="flex-1">
              {editingGoal ? 'Simpan target' : 'Buat target'}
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

      {/* Contribute Modal */}
      <Modal
        isOpen={isContributeModalOpen}
        onClose={() => setIsContributeModalOpen(false)}
        title={`Tambah dana untuk ${selectedGoal?.name}`}
        size="sm"
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div className="bg-sage p-4 rounded-lg mb-4">
            <p className="text-sm text-muted mb-1">Dana terkumpul</p>
            <p className="text-xl font-serif font-bold tabular-nums text-accent">
              {ledgerMoney(selectedGoal?.current_amount ?? 0, 'USD')} / {ledgerMoney(selectedGoal?.target_amount ?? 0, 'USD')}
            </p>
          </div>

          <Input
            label="Jumlah kontribusi"
            type="number"
            step="0.01"
            value={contributeAmount}
            onChange={(e) => setContributeAmount(e.target.value)}
            required
            placeholder="0.00"
            autoFocus
          />

          <div className="flex space-x-3 pt-4">
            <Button type="submit" variant="primary" className="flex-1">
              Tambah dana
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setIsContributeModalOpen(false)}
            >
              Batal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
