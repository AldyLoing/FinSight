import type { ReactNode } from 'react';
import { Brand } from './Brand';

export function AuthPanel({ title, children }: { title: string; children: ReactNode }) {
  return <main className="grid min-h-dvh place-items-center px-4 py-8">
    <div className="w-full max-w-md">
      <div className="mb-4"><Brand /></div>
      <section className="panel !p-5 sm:!p-8">
        <h1 className="page-title mb-6">{title}</h1>
        {children}
      </section>
    </div>
  </main>;
}
