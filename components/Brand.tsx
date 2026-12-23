import { Activity } from 'lucide-react';
import Link from 'next/link';

export function Brand({ href = '/' }: { href?: string }) {
  return <Link href={href} className="inline-flex min-h-11 items-center gap-2.5 font-serif text-2xl font-bold">
    <Activity aria-hidden className="text-accent" size={25} strokeWidth={1.6} />FinSight
  </Link>;
}
