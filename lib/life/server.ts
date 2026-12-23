import { NextResponse } from 'next/server';
import { ApiError, handleApiError } from '@/lib/api';
import { resources } from './resources';

export function findResource(key: string) {
  if (!Object.prototype.hasOwnProperty.call(resources, key)) throw new ApiError(404, 'Not found');
  return resources[key];
}

export function lifeError(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  // Tabel belum dibuat: scripts/supabase/life.sql belum dijalankan.
  if (code === '42P01' || code === 'PGRST205') {
    return NextResponse.json({ error: 'Tabel aktivitas belum dibuat. Jalankan scripts/supabase/life.sql.' }, { status: 503 });
  }
  if (code === '23505') return NextResponse.json({ error: 'Data sudah ada.' }, { status: 409 });
  return handleApiError(error);
}
