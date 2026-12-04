'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AuthPanel } from '@/components/AuthPanel';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { createBrowserClient } from '@/lib/db';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const supabase = createBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      window.location.href = '/dashboard';
    } catch (err) {
      setError(err instanceof Error && err.message === 'Invalid login credentials'
        ? 'Email atau kata sandi salah.'
        : 'Permintaan belum berhasil. Periksa koneksi dan coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return <AuthPanel title="Masuk ke FinSight">
    <form onSubmit={handleLogin} className="space-y-4">
      <Input label="Email" name="email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
      <Input label="Kata sandi" name="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
      {error && <p className="error-message" role="alert">{error}</p>}
      <Button type="submit" className="w-full" isLoading={loading}>Masuk</Button>
    </form>
    <p className="mt-5 text-sm text-muted">Belum punya akun?{' '}
      <Link className="font-semibold text-accent underline underline-offset-4" href="/auth/signup">Daftar</Link>
    </p>
  </AuthPanel>;
}
