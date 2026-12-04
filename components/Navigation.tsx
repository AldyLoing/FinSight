'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { CalendarDays, Home, Landmark, List, LogOut, Menu } from 'lucide-react';
import { useState } from 'react';
import { createBrowserClient } from '@/lib/db';
import { Brand } from './Brand';

const planRoutes = [
  { href: '/budgets', label: 'Anggaran' },
  { href: '/goals', label: 'Target' },
  { href: '/debts', label: 'Utang' },
];

const sections = [
  { href: '/dashboard', label: 'Ringkasan', icon: Home },
  { href: '/transactions', label: 'Transaksi', icon: List },
  { href: '/budgets', label: 'Rencana', icon: CalendarDays },
  { href: '/accounts', label: 'Rekening', icon: Landmark },
];

export function PlanTabs() {
  const pathname = usePathname();
  return <nav aria-label="Rencana" className="mb-6 flex gap-2 border-b border-line">
    {planRoutes.map(({ href, label }) => <Link key={href} href={href}
      aria-current={href === pathname ? 'page' : undefined}
      className={`flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold ${href === pathname ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}>
      {label}
    </Link>)}
  </nav>;
}

export function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    setError('');
    try {
      const { error } = await createBrowserClient().auth.signOut();
      if (error) throw error;
      router.replace('/auth/login');
    } catch {
      setError('Belum bisa keluar. Coba lagi.');
    } finally {
      setPending(false);
    }
  }

  const accountMenu = <details className="relative">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 rounded-lg px-3 font-medium text-muted hover:bg-sage">
      <Menu size={19} aria-hidden /> <span className="sr-only lg:not-sr-only">Menu akun</span>
    </summary>
    <div className="absolute right-0 z-30 w-48 rounded-lg border border-line bg-surface p-1 shadow-lg lg:bottom-full lg:left-0">
      <Link className="block rounded px-3 py-3 hover:bg-sage" href="/insights">Analisis</Link>
      <Link className="block rounded px-3 py-3 hover:bg-sage" href="/forecast">Proyeksi</Link>
      <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded px-3 hover:bg-sage" onClick={signOut} disabled={pending}>
        <LogOut size={16} aria-hidden /> Keluar
      </button>
      {error && <p role="alert" className="error-message">{error}</p>}
    </div>
  </details>;

  return <>
    <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-52 lg:flex-col lg:border-r lg:border-line lg:bg-surface lg:px-4 lg:py-6">
      <div className="mb-6 border-b border-line px-2 pb-4"><Brand href="/dashboard" /></div>
      <nav aria-label="Navigasi utama" className="grid gap-1">
        {sections.map(({ href, label, icon: Icon }) => {
          const active = href === '/budgets' ? planRoutes.some(item => item.href === pathname) : pathname === href;
          return <Link key={href} href={href} aria-current={active ? (pathname === href ? 'page' : 'location') : undefined}
            className={`flex min-h-12 items-center gap-3 rounded-lg px-3 font-medium ${active ? 'bg-sage text-accent' : 'text-ink hover:bg-paper'}`}>
            <Icon size={20} aria-hidden strokeWidth={1.65} />{label}
          </Link>;
        })}
      </nav>
      <div className="mt-auto border-t border-line pt-3">{accountMenu}</div>
    </aside>
    <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-2 lg:hidden">
      <Brand href="/dashboard" />{accountMenu}
    </header>
    <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-surface px-1 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))] lg:hidden">
      {sections.map(({ href, label, icon: Icon }) => {
        const active = href === '/budgets' ? planRoutes.some(item => item.href === pathname) : pathname === href;
        return <Link key={href} href={href} aria-current={active ? (pathname === href ? 'page' : 'location') : undefined}
          className={`mx-0.5 flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[11px] font-semibold sm:text-xs ${active ? 'bg-sage text-accent' : 'text-muted'}`}>
          <Icon size={19} aria-hidden strokeWidth={1.7} />{label}
        </Link>;
      })}
    </nav>
  </>;
}
