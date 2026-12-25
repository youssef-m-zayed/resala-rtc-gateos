import type { Metadata } from 'next';
import { IBM_Plex_Sans_Arabic, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { AppPreferencesProvider } from '@/components/AppPreferencesProvider';
import './globals.css';

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-latin',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://resala-rtc-gateos.vercel.app');

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'GateOS — منصة التشغيل الذكية للفعاليات والتذاكر والشهادات',
  description:
    'منصة SaaS متعددة المنظمات لإدارة الفعاليات والتذاكر المدفوعة، بوابات الدخول Offline، وتتبع الجلسات والشهادات الموثقة بـ SHA-256.',
  manifest: '/manifest.json',
  openGraph: {
    title: 'GateOS — The Event Operations, Smart Ticketing & Credentials OS',
    description:
      'Launch white-label summits in 60s with 3D wallet passes, offline-resilient QR gate telemetry, exhibitor lead scanners, CME credits, and an AES-256 Event Bus.',
    type: 'website',
    images: [
      {
        url: '/images/og-cover.jpg',
        width: 1408,
        height: 768,
        alt: 'GateOS — Event Operations Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GateOS — Event Operating System',
    description:
      'Multi-tenant event ticketing, QR gate telemetry, verifiable credentials & workflow automation.',
    images: ['/images/og-cover.jpg'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${ibmPlexArabic.variable} ${plusJakarta.variable} ${jetbrains.variable}`}
    >
      <body className="bg-[#F6F8FB] dark:bg-[#070A12] text-slate-900 dark:text-slate-100 antialiased min-h-screen selection:bg-[#E11D48]/20 selection:text-[#E11D48]">
        <AppPreferencesProvider>{children}</AppPreferencesProvider>
      </body>
    </html>
  );
}
