import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });
const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display' });

export const metadata: Metadata = {
  title: 'FinSight · Pelacak Hidup',
  description: 'Kelola latihan, kebiasaan, tugas, tubuh, dan keuangan di satu tempat.',
};

export const viewport: Viewport = { interactiveWidget: 'resizes-content' };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className={`${inter.className} ${display.variable}`}>{children}</body>
    </html>
  );
}
