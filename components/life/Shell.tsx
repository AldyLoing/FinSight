'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Navigation } from '@/components/Navigation';

export function Shell({ sub, title, action, error, onRetry, children }: {
  sub: string; title: string; action?: ReactNode; error?: string; onRetry?: () => void; children: ReactNode;
}) {
  return <div className="min-h-dvh pb-24 lg:pb-0 lg:pl-52">
    <Navigation />
    <main className="mx-auto max-w-5xl space-y-4 px-4 py-5 sm:px-7 lg:py-8">
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0"><p className="text-sm text-muted">{sub || '\u00a0'}</p><h1 className="page-title">{title}</h1></div>
        {action}
      </header>
      {error && <p role="alert" className="error-message">{error}{' '}
        {error.startsWith('Sesi') ? <Link className="font-semibold underline" href="/auth/login">Masuk</Link>
          : onRetry && <button className="font-semibold underline" onClick={onRetry}>Muat ulang</button>}</p>}
      {children}
    </main>
  </div>;
}

export function Check({ checked, label, meta, disabled, onChange }: {
  checked: boolean; label: string; meta?: ReactNode; disabled?: boolean; onChange: (checked: boolean) => void;
}) {
  return <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3">
    <input type="checkbox" className="h-[22px] w-[22px] shrink-0 accent-[var(--accent)]" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
    <span className={`min-w-0 flex-1 break-words ${checked ? 'text-muted line-through' : ''}`}>{label}</span>
    {meta && <span className="shrink-0 text-sm text-muted">{meta}</span>}
  </label>;
}
