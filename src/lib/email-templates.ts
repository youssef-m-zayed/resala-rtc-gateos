export function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface TemplateVars {
  name?: string;
  code?: string;
  event?: string;
  date?: string;
  time?: string;
  venue?: string;
  category?: string;
  claimUrl?: string;
  verifyUrl?: string;
  serial?: string;
}

export function interpolateTemplate(
  template: string,
  vars: TemplateVars,
  htmlEscapeValues = false
): string {
  const val = (v?: string) => (htmlEscapeValues ? escapeHtml(v || '') : v || '');
  return String(template || '')
    .replace(/\{\{name\}\}/g, val(vars.name))
    .replace(/\{\{code\}\}/g, val(vars.code))
    .replace(/\{\{event\}\}/g, val(vars.event))
    .replace(/\{\{date\}\}/g, val(vars.date))
    .replace(/\{\{time\}\}/g, val(vars.time))
    .replace(/\{\{venue\}\}/g, val(vars.venue))
    .replace(/\{\{category\}\}/g, val(vars.category))
    .replace(/\{\{claimUrl\}\}/g, val(vars.claimUrl))
    .replace(/\{\{verifyUrl\}\}/g, val(vars.verifyUrl))
    .replace(/\{\{serial\}\}/g, val(vars.serial));
}

export function buildEventIcsContent(params: {
  eventName: string;
  eventDate: string;
  venue: string;
  ticketCode: string;
}): string {
  const dateCompact = params.eventDate.replace(/-/g, '') || '20261211';
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Resala RTC GateOS//GateOS Cloud//AR',
    'BEGIN:VEVENT',
    `UID:${params.ticketCode}@gateos-resala-rtc`,
    `DTSTAMP:${dateCompact}T080000Z`,
    `DTSTART:${dateCompact}T100000`,
    `DTEND:${dateCompact}T170000`,
    `SUMMARY:${params.eventName}`,
    `LOCATION:${params.venue}`,
    `DESCRIPTION:Ticket Code: ${params.ticketCode}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function buildExecutiveEmailHtml(params: {
  type: 'ticket' | 'certificate' | 'announcement';
  orgName?: string;
  eventName: string;
  eventDate: string;
  eventTime?: string;
  venue: string;
  accentColor?: string;
  recipientName: string;
  category?: string;
  ticketCode?: string;
  qrPayload?: string;
  qrImgSrc?: string;
  customBodyText?: string;
  claimUrl?: string;
  verifyUrl?: string;
  serialNumber?: string;
  sha256Hash?: string;
}): string {
  const accent = /^#[0-9A-Fa-f]{6}$/.test(params.accentColor || '') ? params.accentColor! : '#BE123C';
  const org = escapeHtml(params.orgName || 'جمعية رسالة — نشاط RTC فرع المهندسين');
  const eventName = escapeHtml(params.eventName);
  const recipient = escapeHtml(params.recipientName || 'ضيفنا الكريم');
  const dateStr = escapeHtml(params.eventDate);
  const timeStr = escapeHtml(params.eventTime || '10:00 AM');
  const venueStr = escapeHtml(params.venue);
  const catStr = escapeHtml(params.category || 'مشارك');
  const customHtml = params.customBodyText
    ? escapeHtml(params.customBodyText).replace(/\n/g, '<br/>')
    : '';

  const qrBlock =
    params.type === 'ticket' && params.qrPayload
      ? `
      <div style="margin:20px auto;padding:18px;border:1px solid #e2e8f0;border-radius:14px;background:#f8fafc;max-width:340px;">
        ${
          params.qrImgSrc
            ? `<img src="${params.qrImgSrc}" alt="QR Ticket" width="220" height="220" style="display:block;margin:0 auto 12px;border:6px solid #0B1120;border-radius:12px;background:#ffffff;" />`
            : ''
        }
        <div style="font-family:monospace;font-size:15px;font-weight:800;color:#0B1120;letter-spacing:0.5px;">
          ${escapeHtml(params.ticketCode || '')}
        </div>
        <div style="font-family:monospace;font-size:11px;color:#059669;margin-top:4px;word-break:break-all;">
          ${escapeHtml(params.qrPayload.split('|')[3] || '')}
        </div>
      </div>
    `
      : '';

  const certBlock =
    params.type === 'certificate' && params.serialNumber
      ? `
      <div style="margin:20px auto;padding:18px;border:2px solid #059669;border-radius:14px;background:#ecfdf5;max-width:440px;text-align:right;">
        <div style="font-size:12px;font-weight:700;color:#065f46;">شهادة إتمام وحضور موثقة تشفيرياً (SHA-256)</div>
        <div style="font-family:monospace;font-size:16px;font-weight:800;color:#0B1120;margin-top:6px;">
          ${escapeHtml(params.serialNumber)}
        </div>
        ${
          params.sha256Hash
            ? `<div style="font-family:monospace;font-size:11px;color:#047857;margin-top:4px;word-break:break-all;">Digest: ${escapeHtml(params.sha256Hash)}</div>`
            : ''
        }
        ${
          params.verifyUrl
            ? `<div style="margin-top:14px;"><a href="${escapeHtml(params.verifyUrl)}" style="display:inline-block;padding:10px 18px;background:#0B1120;color:#ffffff;text-decoration:none;border-radius:10px;font-size:12px;font-weight:700;">عرض وتحميل الشهادة الرسمية ✓</a></div>`
            : ''
        }
      </div>
    `
      : '';

  const claimCta =
    params.claimUrl && params.type !== 'certificate'
      ? `<div style="margin-top:16px;"><a href="${escapeHtml(params.claimUrl)}" style="display:inline-block;padding:11px 22px;background:${accent};color:#ffffff;text-decoration:none;border-radius:10px;font-size:13px;font-weight:700;">فتح بطاقة الـ Boarding Pass والتحميل</a></div>`
      : '';

  return `
    <div dir="rtl" style="font-family:Cairo,Tahoma,Arial,sans-serif;max-width:600px;margin:16px auto;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;background:#ffffff;color:#0B1120;">
      <div style="background:#0B1120;color:#ffffff;padding:24px 28px;border-bottom:4px solid ${accent};">
        <div style="color:#FBBF24;font-size:12px;font-weight:700;">${org}</div>
        <h2 style="margin:6px 0 0;font-size:20px;line-height:1.4;">${eventName}</h2>
        <div style="color:#cbd5e1;font-size:12px;margin-top:6px;">${dateStr} • ${timeStr} — ${venueStr}</div>
      </div>
      <div style="padding:26px 28px;text-align:center;">
        <h3 style="margin:0 0 8px;font-size:17px;">أهلاً ${recipient}</h3>
        <div style="display:inline-block;padding:3px 10px;border-radius:8px;background:#f1f5f9;color:#334155;font-size:12px;font-weight:700;margin-bottom:14px;">
          ${catStr}
        </div>
        ${
          customHtml
            ? `<p style="font-size:14px;line-height:1.75;color:#334155;margin:10px 0 16px;">${customHtml}</p>`
            : ''
        }
        ${qrBlock}
        ${certBlock}
        ${claimCta}
        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
          منصة إدارة وتوثيق فعاليات جمعية رسالة RTC — التوقيع التشفيري HMAC-SHA256 يحمي هذا التصريح من التكرار أو التزوير.
        </div>
      </div>
    </div>
  `.trim();
}
