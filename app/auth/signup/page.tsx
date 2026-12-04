'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AuthPanel } from '@/components/AuthPanel';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { createBrowserClient } from '@/lib/db';

export default function SignUpPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi belum cocok.');
      setLoading(false);
      return;
    }

    try {
      const supabase = createBrowserClient();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });

      if (error) throw error;

      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error && err.message === 'Invalid login credentials'
        ? 'Email atau kata sandi salah.'
        : 'Permintaan belum berhasil. Periksa koneksi dan coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  if (success) return <AuthPanel title="Periksa email">
    <p className="mb-5 text-muted" role="status">Buka tautan konfirmasi yang dikirim ke email Anda, lalu masuk ke FinSight.</p>
    <Link className="action" href="/auth/login">Ke halaman masuk</Link>
  </AuthPanel>;

  return <AuthPanel title="Buat akun">
    <form onSubmit={handleSignUp} className="space-y-4">
      <Input label="Email" name="email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
      <Input label="Kata sandi" name="password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6}/>
      <Input label="Konfirmasi kata sandi" name="confirmPassword" type="password" autoComplete="new-password" minLength={6} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
      {error && <p className="error-message" role="alert">{error}</p>}
      <Button type="submit" className="w-full" isLoading={loading}>Daftar</Button>
    </form>
    <p className="mt-5 text-sm text-muted">Sudah punya akun?{' '}
      <Link className="font-semibold text-accent underline underline-offset-4" href="/auth/login">Masuk</Link>
    </p>
  </AuthPanel>;
}
