'use client';

import { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Navigation } from '@/components/Navigation';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { ledgerMoney } from '@/lib/utils/currency';
import { readJSON } from '@/lib/utils/request';
import type { Forecast } from '@/lib/models/forecast';

type Scenario = 'realistic' | 'optimistic' | 'pessimistic';
type StoredForecast = Partial<Forecast> & { id: string; forecast_date?: string; predicted_balance?: number; confidence?: number };
const scenarios = [
  { value: 'realistic', label: 'Dasar' },
  { value: 'optimistic', label: 'Optimistis' },
  { value: 'pessimistic', label: 'Pesimistis' },
];
const horizons = [30, 60, 90, 180].map(days => ({ value: String(days), label: days + ' hari' }));

export default function ForecastPage() {
  const [items, setItems] = useState<StoredForecast[]>();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [days, setDays] = useState('90');
  const [scenario, setScenario] = useState<Scenario>('realistic');
  const [selected, setSelected] = useState('');

  async function load() {
    setError('');
    try {
      const result = await readJSON<{forecasts: StoredForecast[]}>('/api/forecast');
      setItems(result.forecasts);
    } catch (error) {
      setError((error as Error).message);
    }
  }
  useEffect(() => { void load(); }, []);

  async function generate() {
    setGenerating(true);
    setError('');
    try {
      const response = await fetch('/api/forecast', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ horizon_days: Number(days) }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(response.status === 400 && data.error ? data.error : 'Proyeksi belum bisa dibuat. Coba lagi.');
        return;
      }
      const result: { forecast: StoredForecast } = await response.json();
      setItems(previous => [result.forecast, ...(previous ?? []).filter(row => row.id !== result.forecast.id)].slice(0, 10));
      setSelected(result.forecast.id);
    } catch {
      setError('Proyeksi belum bisa dimuat. Periksa koneksi dan muat ulang daftar.');
    } finally {
      setGenerating(false);
    }
  }

  const forecast = items?.find(item => item.id === selected) || items?.[0];
  const points = forecast?.details?.daily_points ?? (forecast?.forecast_date && forecast.predicted_balance != null
    ? [{ date: forecast.forecast_date, predicted_balance: forecast.predicted_balance, confidence: forecast.confidence ?? 0 }] : []);
  const cash = forecast?.details?.currency;
  const format = (value: number) => cash ? ledgerMoney(value, cash) : new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value);
  const base = forecast?.summary?.starting_balance;
  const target = forecast?.details?.scenarios?.[scenario];
  const chartData = points.map((point, index) => ({
    date: point.date,
    balance: scenario !== 'realistic' && base != null && target != null
      ? base + (target - base) * (index + 1) / points.length
      : point.predicted_balance,
  }));
  const projected = chartData.at(-1)?.balance;
  const minimum = chartData.length ? Math.min(...chartData.map(point => point.balance)) : undefined;

  return <div className="min-h-dvh pb-20 lg:pb-0 lg:pl-52"><Navigation />
    <main className="mx-auto max-w-[1320px] space-y-4 px-4 py-6 sm:px-7">
      <header><h1 className="page-title">Proyeksi</h1><p className="mt-1 text-muted">Perkirakan perubahan saldo berdasarkan riwayat arus kas.</p></header>
      <section className="panel grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" aria-label="Pengaturan proyeksi">
        <Select label="Horizon baru" value={days} onChange={e => setDays(e.target.value)} options={horizons} />
        <Select label="Skenario tampilan" value={scenario} onChange={e => setScenario(e.target.value as Scenario)} options={scenarios} disabled={!forecast?.details?.scenarios} />
        <Button isLoading={generating} onClick={generate}>Buat proyeksi</Button>
      </section>
      {error && <p className="error-message" role="alert">{error} <button className="underline" onClick={load}>Muat ulang</button></p>}
      {!items ? !error && <p className="panel" role="status">Memuat proyeksi…</p> : !chartData.length
        ? <p className="panel text-muted">Belum ada proyeksi. Pilih horizon, lalu buat proyeksi.</p> : <>
          <section className="panel space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="section-title">Perkiraan saldo · {chartData.length} hari</h2>
              {items.length > 1 && <div className="min-w-0"><Select label="Riwayat proyeksi" value={forecast?.id || ''} onChange={e => setSelected(e.target.value)}
                options={items.map(item => ({ value: item.id, label: (item.created_at ? new Date(item.created_at).toLocaleString('id-ID') : item.forecast_date || 'Simpanan') + (item.horizon_days ? ' · ' + item.horizon_days + ' hari' : '') }))} /></div>}
            </div>
            <p className="text-sm text-muted">{!cash ? 'Mata uang proyeksi lama tidak tercatat.' : forecast?.details?.rate_status === 'fallback' ? 'Konversi memakai perkiraan kurs.' : 'Perkiraan berdasarkan transaksi historis.'}</p>
            <div className="h-56 min-w-0" role="img" aria-label={`Perkiraan saldo akhir ${projected == null ? 'tidak tersedia' : format(projected)}`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="date" minTickGap={35} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                  <YAxis width={62} tick={{ fill: 'var(--muted)', fontSize: 11 }} tickFormatter={v => new Intl.NumberFormat('id-ID', { notation: 'compact' }).format(v)} />
                  <Tooltip contentStyle={{ background: 'var(--surface)', borderColor: 'var(--line)' }} formatter={(v: number) => format(v)} />
                  <Line dataKey="balance" name="Perkiraan" stroke="var(--accent)" strokeWidth={2} strokeDasharray="5 3" dot={chartData.length === 1} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <dl className="grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
              <div><dt className="text-sm text-muted">Saldo akhir</dt><dd className="font-serif text-2xl font-bold tabular-nums">{format(projected!)}</dd></div>
              <div><dt className="text-sm text-muted">Saldo terendah</dt><dd className="font-serif text-2xl font-bold tabular-nums">{format(minimum!)}</dd></div>
            </dl>
            {minimum != null && minimum < 0 && <p className="error-message">Saldo diperkirakan turun di bawah nol.</p>}
          </section>
          <section className="panel">
            <h2 className="section-title mb-3">Rincian harian</h2>
            <table className="w-full text-sm">
              <thead><tr className="text-muted"><th scope="col" className="pb-2 text-left">Tanggal</th><th scope="col" className="pb-2 text-right">Perkiraan saldo</th></tr></thead>
              <tbody className="divide-y divide-line border-t border-line">
                {chartData.slice(0, 7).map(point => <tr key={point.date}>
                  <td className="py-2">{point.date}</td><td className="py-2 text-right tabular-nums">{format(point.balance)}</td>
                </tr>)}
              </tbody>
            </table>
            {chartData.length > 7 && <details className="mt-2">
              <summary className="cursor-pointer py-3 text-sm text-accent">Lihat {chartData.length - 7} tanggal berikutnya</summary>
              <dl className="divide-y divide-line">{chartData.slice(7).map(point => <div key={point.date} className="flex justify-between gap-3 py-2 text-sm"><dt>{point.date}</dt><dd className="tabular-nums">{format(point.balance)}</dd></div>)}</dl>
            </details>}
          </section>
        </>}
    </main>
  </div>;
}
