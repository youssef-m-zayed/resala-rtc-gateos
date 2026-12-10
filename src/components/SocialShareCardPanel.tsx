'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import { usePreferences } from '@/components/AppPreferencesProvider';
import {
  downloadSocialAttendingCardPng,
  renderSocialAttendingCard,
} from '@/lib/canvas-assets';

export function SocialShareCardPanel({
  eventName,
  eventDate,
  eventTime,
  venue,
  accentColor,
  logoUrl,
  attendeeName,
  category,
  eventSlug,
  customTemplate,
}: {
  eventName: string;
  eventDate: string;
  eventTime?: string;
  venue: string;
  accentColor?: string;
  logoUrl?: string | null;
  attendeeName: string;
  category?: string;
  eventSlug?: string;
  customTemplate?: string | null;
}) {
  const { t } = usePreferences();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedPost, setCopiedPost] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderSocialAttendingCard(canvasRef.current, {
      eventName,
      eventDate,
      eventTime,
      venue,
      accentColor,
      logoUrl,
      attendeeName,
      category,
    }).catch(() => {});
  }, [eventName, eventDate, eventTime, venue, accentColor, logoUrl, attendeeName, category]);

  const registerUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/register${eventSlug ? `?event=${encodeURIComponent(eventSlug)}` : ''}`
      : 'https://resala-rtc-gateos.vercel.app/register';

  const shareText = (
    customTemplate ||
    'أتشرف بالمشاركة في {{event}} يوم {{date}}! 🎫 سجّل الآن واحجز مقعدك مجاناً: {{registerUrl}}'
  )
    .replace(/\{\{event\}\}/g, eventName)
    .replace(/\{\{date\}\}/g, eventDate)
    .replace(/\{\{name\}\}/g, attendeeName)
    .replace(/\{\{registerUrl\}\}/g, registerUrl);

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
  const linkedinHref = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(registerUrl)}`;

  return (
    <section
      data-testid="viral-attending-section"
      className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#BE123C]" />
            <span>{t('شارك حضورك مع أصدقائك (بدون كود التذكرة)', 'Share Your Attendance Card (Safe Public Graphic)')}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              'تصميم مربع 1080×1080 آمن للمشاركة على السوشيال ميديا بدون أي باركود أو كود دخول.',
              'Safe 1080×1080 social badge with zero QR ticket codes so your entry stays protected.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            downloadSocialAttendingCardPng({
              eventName,
              eventDate,
              eventTime,
              venue,
              accentColor,
              logoUrl,
              attendeeName,
              category,
            })
          }
          className="h-9 px-4 rounded-xl bg-[#0B1120] dark:bg-[#BE123C] text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t('تحميل بطاقة "أنا حاضر!" PNG', 'Download Attending Card PNG')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-5 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#0B1120] p-2">
          <canvas
            ref={canvasRef}
            width={1080}
            height={1080}
            data-testid="viral-attending-canvas"
            className="w-full max-w-[360px] h-auto mx-auto rounded-lg"
          />
        </div>

        <div className="md:col-span-7 space-y-3 text-xs">
          <label className="block font-bold text-slate-700 dark:text-slate-300">
            {t('منشور جاهز للمشاركة مع رابط التسجيل', 'Ready-to-Share Caption + Registration Link')}
          </label>
          <textarea
            readOnly
            rows={4}
            value={shareText}
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 leading-relaxed"
          />
          <div className="flex flex-wrap gap-2">
            <a
              href={linkedinHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-4 rounded-xl bg-[#0A66C2] text-white font-bold inline-flex items-center gap-1.5"
            >
              <span>LinkedIn</span>
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-4 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5"
            >
              <span>WhatsApp</span>
            </a>
            <a
              href={xHref}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-4 rounded-xl bg-slate-900 dark:bg-white/15 text-white font-bold inline-flex items-center gap-1.5"
            >
              <span>X (Twitter)</span>
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareText);
                setCopiedPost(true);
                setTimeout(() => setCopiedPost(false), 1800);
              }}
              className="h-9 px-4 rounded-xl border border-slate-200 dark:border-white/10 font-bold inline-flex items-center gap-1.5"
            >
              {copiedPost ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{t('نسخ المنشور', 'Copy Post')}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
