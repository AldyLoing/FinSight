import Link from 'next/link';
import { Brand } from '@/components/Brand';
import { ArrowRight } from 'lucide-react';

export default function Home() {
  return <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-5 sm:px-10">
    <header className="flex items-center justify-between border-b border-line py-4">
      <Brand /><Link className="inline-flex min-h-11 items-center px-3 font-semibold text-accent" href="/auth/login">Masuk</Link>
    </header>
    <section className="my-auto max-w-2xl py-20">
      <h1 className="text-5xl font-bold leading-tight sm:text-7xl">Buku Kas Modern</h1>
      <p className="my-6 max-w-md text-lg text-muted">Catat transaksi, pantau anggaran, dan lihat ke mana uang Anda mengalir.</p>
      <Link href="/dashboard" className="action">Buka ringkasan <ArrowRight size={18} aria-hidden /></Link>
    </section>
  </main>;
}
