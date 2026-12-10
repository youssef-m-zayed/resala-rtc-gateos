import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GateOS Enterprise Cloud — Multi-Tenant Event & Verification OS',
  description: 'Global event check-in, self-serve QR ticketing, and cryptographic certificate verification.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
