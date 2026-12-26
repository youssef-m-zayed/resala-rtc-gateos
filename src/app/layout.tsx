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

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://gateos-platform.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'GateOS — End-to-End Event Operations Team & Command OS',
  description:
    'Run complete events from idea, budget & team shifts to offline-resilient QR doors, speaker backstage production, sponsor lead capture & audited SHA-256 credentials.',
  manifest: '/manifest.json',
  openGraph: {
    title: 'GateOS — Full-Lifecycle Event Operations Command System',
    description:
      'Replace fragmented spreadsheets and DIY QR forms with an integrated A-to-Z operating system for event teams, ops rooms, gates, exhibitors & executive reports.',
    type: 'website',
    images: [
      {
        url: '/images/og-cover.jpg',
        width: 1408,
        height: 768,
        alt: 'GateOS — End-to-End Event Operations Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GateOS — End-to-End Event Operations OS',
    description:
      'Full A-to-Z team workflows: ops room, budgets, speaker portals, offline QR gates, exhibitor scanners & verified credentials.',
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
      <body className="bg-[#F5F5F7] dark:bg-[#000000] text-[#1D1D1F] dark:text-[#F5F5F7] antialiased min-h-screen selection:bg-[#0071E3]/15 selection:text-[#0071E3]">
        <AppPreferencesProvider>{children}</AppPreferencesProvider>
      </body>
    </html>
  );
}
