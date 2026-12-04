'use client';

import { useEffect, useState } from 'react';
import { createBrowserClient } from '@/lib/db';
import { Navigation } from '@/components/Navigation';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { getExchangeRates, convertCurrency, convertKnownRate, ledgerMoney, SUPPORTED_CURRENCIES } from '@/lib/utils/currency';

interface Account {
  id: string;
  name: string;
  type: string;
  balance: number;
  currency: string;
  institution?: string;
  notes?: string;
  hidden?: boolean;
  created_at: string;
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>({});
  const [displayCurrency, setDisplayCurrency] = useState('IDR');
  const [formData, setFormData] = useState({
    name: '',
    type: 'bank',
    balance: '',
    currency: 'IDR',
    institution: '',
    hidden: false,
    notes: '',
  });

  useEffect(() => {
    checkAuth();
    fetchAccounts();
    loadExchangeRates();
    if (new URLSearchParams(window.location.search).get('new') === '1') setIsModalOpen(true);
  }, []);

  async function loadExchangeRates() {
    const rates = await getExchangeRates('USD');
    setExchangeRates(rates);
  }

  async function checkAuth() {
    const supabase = createBrowserClient();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      window.location.href = '/auth/login';
    }
  }

  async function fetchAccounts() {
    setLoadError(false);
    try {
      const res = await fetch('/api/accounts');
      if (res.ok) {
        const data = await res.json();
        setAccounts(data.accounts || []);
      } else setLoadError(true);
    } catch (error) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  function openModal(account?: Account) {
    if (account) {
      setEditingAccount(account);
      setFormData({
        name: account.name || '',
        type: account.type || 'bank',
        balance: account.balance?.toString() || '0',
        currency: account.currency || 'USD',
        institution: account.institution || '',
        hidden: account.hidden ?? false,
        notes: account.notes || '',
      });
    } else {
      setEditingAccount(null);
      setFormData({
        name: '',
        type: 'bank',
        balance: '',
        currency: 'USD',
        institution: '',
        hidden: false,
    notes: '',
      });
    }
    setIsModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    const balanceValue = parseFloat(formData.balance);
    
    const payload = {
      name: formData.name,
      type: formData.type,
      currency: formData.currency,
      institution: formData.institution,
      notes: formData.notes,
      hidden: formData.hidden,
      ...(!editingAccount || balanceValue !== editingAccount.balance ? { initial_balance: balanceValue, balance: balanceValue } : {}),
    };

    try {
      if (editingAccount) {
        // Update
        const res = await fetch(`/api/accounts/${editingAccount.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        
        if (res.ok) {
          await fetchAccounts();
          setIsModalOpen(false);
        } else {
          const error = await res.json();
          alert(`Error: ${error.error || 'Rekening belum bisa diubah.'}`);
        }
      } else {
        // Create
        const res = await fetch('/api/accounts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        
        if (res.ok) {
          await fetchAccounts();
          setIsModalOpen(false);
        } else {
          const error = await res.json();
          alert(`Error: ${error.error || 'Rekening belum bisa dibuat.'}`);
        }
      }
    } catch (error) {
      console.error('Error saving account:', error);
      alert('An error occurred while saving the account');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Hapus rekening ini?')) return;
    
    try {
      const res = await fetch(`/api/accounts/${id}`, {
        method: 'DELETE',
      });
      
      if (res.ok) {
        await fetchAccounts();
      }
    } catch (error) {
      console.error('Error deleting account:', error);
    }
  }

  const totalBalance = accounts.reduce((sum, acc) => {
    if (Object.keys(exchangeRates).length === 0) return sum + acc.balance;
    const convertedAmount = convertCurrency(acc.balance, acc.currency, displayCurrency, exchangeRates);
    return sum + convertedAmount;
  }, 0);
  
  const totalAssets = accounts
    .filter(acc => acc.type !== 'liability' && acc.type !== 'loan')
    .reduce((sum, acc) => {
      if (Object.keys(exchangeRates).length === 0) return sum + acc.balance;
      const convertedAmount = convertCurrency(acc.balance, acc.currency, displayCurrency, exchangeRates);
      return sum + convertedAmount;
    }, 0);
    
  const totalLiabilities = accounts
    .filter(acc => acc.type === 'liability' || acc.type === 'loan' || acc.type === 'credit')
    .reduce((sum, acc) => {
      if (Object.keys(exchangeRates).length === 0) return sum + Math.abs(acc.balance);
      const convertedAmount = convertCurrency(Math.abs(acc.balance), acc.currency, displayCurrency, exchangeRates);
      return sum + convertedAmount;
    }, 0);

  const accountTypes = [
    { value: 'bank', label: 'Rekening bank' },
    { value: 'cash', label: 'Tunai' },
    { value: 'credit', label: 'Kartu kredit' },
    { value: 'ewallet', label: 'Dompet digital' },
    { value: 'investment', label: 'Investasi' },
    { value: 'loan', label: 'Pinjaman' },
    { value: 'other', label: 'Lainnya' },
  ];

  if (loading) {
    return (
      <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
        <Navigation />
        <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>
            <p className="text-muted">Memuat rekening…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-paper pb-20 lg:pb-0 lg:pl-52">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {loadError && <p role="alert" className="error-message mb-4">Data rekening belum bisa dimuat. <button className="underline" onClick={fetchAccounts}>Coba lagi</button></p>}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="page-title">Rekening</h1>
            <p className="text-muted mt-1">Kelola saldo dan rekening Anda.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Mata uang tampilan"
              value={displayCurrency}
              onChange={(e) => setDisplayCurrency(e.target.value)}
              options={SUPPORTED_CURRENCIES.map(c => ({ value: c.code, label: `${c.symbol} ${c.code}` }))}
              className="max-w-32"
            />
            <Button onClick={() => openModal()} variant="primary">
              + Tambah rekening
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Total saldo</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-accent">
                  {ledgerMoney(totalBalance, displayCurrency)}
                </p>
              </div>

            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Total aset</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-accent">
                  {ledgerMoney(totalAssets, displayCurrency)}
                </p>
              </div>

            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted mb-1">Total kewajiban</p>
                <p className="text-2xl font-serif font-bold tabular-nums text-danger">
                  {ledgerMoney(totalLiabilities, displayCurrency)}
                </p>
              </div>

            </div>
          </Card>
        </div>

        {/* Accounts Table */}
        <Card>
          <CardHeader>
            <CardTitle>Daftar rekening</CardTitle>
          </CardHeader>
          {accounts.length === 0 ? (
            <div className="text-center py-12 text-muted">
              <p className="mb-4">Belum ada rekening</p>
              <Button onClick={() => openModal()} variant="primary">
                Tambah rekening pertama
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {accounts.map(account => (
                <li key={account.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{account.name}</p>
                    <p className="text-sm text-muted">{accountTypes.find(item => item.value === account.type)?.label ?? account.type} · {account.currency}
                      {account.institution && ' · ' + account.institution}</p>
                    {account.hidden && <Badge>Tersembunyi</Badge>}
                    {account.notes && <p className="break-words text-sm text-muted">{account.notes}</p>}
                  </div>
                  <div className="min-w-0 text-right tabular-nums">
                    <p className="break-words font-serif text-xl font-bold">{ledgerMoney(account.balance, account.currency)}</p>
                    {account.currency !== displayCurrency && <p className="text-xs text-muted">≈ {ledgerMoney(convertKnownRate(account.balance, account.currency, displayCurrency, exchangeRates), displayCurrency)}</p>}
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => openModal(account)}>Ubah</Button>
                    <Button variant="danger" onClick={() => handleDelete(account.id)}>Hapus</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingAccount ? 'Ubah rekening' : 'Tambah rekening'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nama rekening"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            placeholder="Misalnya, Rekening harian"
          />

          <Select
            label="Jenis rekening"
            value={formData.type}
            onChange={(e) => setFormData({ ...formData, type: e.target.value })}
            options={accountTypes}
            required
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Saldo saat ini"
              type="number"
              step="0.01"
              value={formData.balance}
              onChange={(e) => setFormData({ ...formData, balance: e.target.value })}
              required
              placeholder="0.00"
            />

            <Select
              label="Mata uang"
              value={formData.currency}
              onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
              options={SUPPORTED_CURRENCIES.map(c => ({ 
                value: c.code, 
                label: `${c.symbol} ${c.name}` 
              }))}
              required
            />
          </div>

          {/* Real-time conversion display */}
          {formData.balance && formData.currency && Object.keys(exchangeRates).length > 0 && (
            <div className="bg-sage border border-line rounded-lg p-3">
              <p className="text-sm font-medium text-accent mb-2">Konversi mata uang</p>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {SUPPORTED_CURRENCIES
                  .filter(c => c.code !== formData.currency)
                  .slice(0, 4)
                  .map(currency => (
                    <div key={currency.code} className="text-muted">
                      <span className="font-semibold">{currency.code}:</span>{' '}
                      {ledgerMoney(
                        convertCurrency(
                          parseFloat(formData.balance) || 0,
                          formData.currency,
                          currency.code,
                          exchangeRates
                        ),
                        currency.code
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}

          <Input
            label="Institusi (opsional)"
            value={formData.institution}
            onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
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

          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={formData.hidden} onChange={e => setFormData({ ...formData, hidden: e.target.checked })} />
            Sembunyikan rekening
          </label>
          <div className="flex space-x-3 pt-4">
            <Button type="submit" variant="primary" className="flex-1">
              {editingAccount ? 'Simpan rekening' : 'Tambah rekening'}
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
