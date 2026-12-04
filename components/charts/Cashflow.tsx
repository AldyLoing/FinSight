'use client';

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ledgerMoney } from '@/lib/utils/currency';
import type { DashboardSummary } from '@/lib/finance/ledger';

export function Cashflow({ summary }: { summary: DashboardSummary }) {
  const { daily, totals, currency } = summary;
  return <>
    <div role="img" aria-label={`Arus kas kumulatif. Masuk ${ledgerMoney(totals.income, currency)}, keluar ${ledgerMoney(totals.expense, currency)}.`} className="h-44 min-w-0 sm:h-48">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={daily} margin={{ top: 12, right: 10, bottom: 0, left: 2 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(-2)} tick={{ fill: 'var(--muted)', fontSize: 11 }}
            tickLine={false} minTickGap={20} />
          <YAxis width={65} tickFormatter={(amount: number) => new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(amount)}
            tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip contentStyle={{ background: 'var(--surface)', borderColor: 'var(--line)', borderRadius: 8 }}
            labelStyle={{ color: 'var(--ink)' }} formatter={(amount: number) => ledgerMoney(amount, currency)} />
          <Line type="linear" dataKey="incomeCumulative" name="Masuk" stroke="var(--accent)" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="linear" dataKey="expenseCumulative" name="Keluar" stroke="var(--warning-ink)" strokeWidth={2} strokeDasharray="5 3" dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
    <div className="flex justify-center gap-4 text-xs text-muted">
      <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-accent" />Masuk</span>
      <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-warning-ink" />Keluar</span>
    </div>
  </>;
}
