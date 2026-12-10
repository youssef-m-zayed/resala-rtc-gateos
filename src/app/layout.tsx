import type { Metadata } from 'next';
import { Cairo, Inter, JetBrains_Mono } from 'next/font/google';
import { AppPreferencesProvider } from '@/components/AppPreferencesProvider';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  variable: '--font-cairo',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GateOS — منصة إدارة الفعاليات والتذاكر والشهادات',
  description:
    'منصة متكاملة لإدارة الفعاليات والتذاكر المدفوعة وبوابات الدخول وإصدار وتوثيق الشهادات.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${cairo.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <body className="bg-[#F6F8FB] dark:bg-[#070A12] text-slate-900 dark:text-slate-100 antialiased min-h-screen">
        <AppPreferencesProvider>{children}</AppPreferencesProvider>
      </body>
    </html>
  );
}
