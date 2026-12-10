import QRCode from 'qrcode';

export interface BoardingPassOptions {
  eventName: string;
  eventDate: string;
  eventTime?: string;
  venue: string;
  accentColor?: string;
  logoUrl?: string | null;
  attendeeName: string;
  ticketCode: string;
  category?: string;
  major?: string | null;
  qrToken: string;
}

export interface CertificateCanvasOptions {
  organizationName?: string;
  eventName: string;
  eventDate: string;
  venue: string;
  accentColor?: string;
  logoUrl?: string | null;
  attendeeName: string;
  category?: string;
  accreditedHours?: number;
  serialNumber: string;
  sha256Hash: string;
  signatoryName?: string;
  signatoryTitle?: string;
  verifyBaseUrl?: string;
}

function loadOptionalImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderBoardingPassCanvas(
  canvas: HTMLCanvasElement,
  opts: BoardingPassOptions
): Promise<void> {
  const width = 840;
  const height = 460;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = opts.accentColor || '#BE123C';

  // Background Porcelain Card
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Top Executive Header Band (#0B1120)
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, 0, width, 118);

  // Accent vertical & bottom stripe
  ctx.fillStyle = accent;
  ctx.fillRect(0, 118, width, 6);
  ctx.fillRect(0, 0, 12, height);

  // Logo badge (or RTC monogram)
  const logoImg = await loadOptionalImage(opts.logoUrl);
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, 42, 26, 64, 64, 14);
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(42, 26, 64, 64);
    ctx.drawImage(logoImg, 46, 30, 56, 56);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, 42, 26, 64, 64, 14);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 22px Cairo, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GO', 74, 59);
  }

  // Event Heading
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 13px Inter, Cairo, sans-serif';
  ctx.fillText('GATEOS OFFICIAL BOARDING PASS • HMAC-SHA256 VERIFIED', 124, 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px Cairo, Inter, sans-serif';
  ctx.fillText(opts.eventName.slice(0, 48), 124, 82);

  // Perforated tear line between info (left 540px) & QR stub (right 300px)
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(548, 138);
  ctx.lineTo(548, height - 24);
  ctx.stroke();
  ctx.setLineDash([]);

  // Attendee Info Column
  ctx.fillStyle = '#64748B';
  ctx.font = '700 13px Cairo, Inter, sans-serif';
  ctx.fillText('ATTENDEE / المشارك', 42, 168);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 30px Cairo, Inter, sans-serif';
  ctx.fillText(opts.attendeeName.slice(0, 32), 42, 206);

  // Category Pill
  const badgeText = opts.category || 'Attendee';
  ctx.font = '700 14px Cairo, Inter, sans-serif';
  const badgeWidth = Math.min(260, ctx.measureText(badgeText).width + 32);
  drawRoundedRect(ctx, 42, 224, badgeWidth, 34, 8);
  ctx.fillStyle = '#F1F5F9';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillText(badgeText, 58, 246);

  // Date & Time & Venue
  ctx.fillStyle = '#64748B';
  ctx.font = '700 12px Inter, Cairo, sans-serif';
  ctx.fillText('DATE & TIME', 42, 294);
  ctx.fillText('VENUE', 260, 294);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 16px Cairo, Inter, sans-serif';
  ctx.fillText(`${opts.eventDate} • ${opts.eventTime || '10:00 AM'}`, 42, 320);
  ctx.fillText(opts.venue.slice(0, 30), 260, 320);

  // Ticket Code + Signature Strip
  drawRoundedRect(ctx, 42, 356, 476, 68, 12);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = '700 11px JetBrains Mono, monospace';
  ctx.fillText('TICKET SERIAL', 60, 380);
  ctx.fillText('HMAC-256 CHECKSUM', 240, 380);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 18px JetBrains Mono, monospace';
  ctx.fillText(opts.ticketCode, 60, 408);
  const sig = opts.qrToken.split('|')[3] || 'SIGNED';
  ctx.fillStyle = '#059669';
  ctx.fillText(sig, 240, 408);

  // QR Code Stub (Right Side)
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, opts.qrToken, {
    width: 224,
    margin: 1,
    color: { dark: '#0B1120', light: '#FFFFFF' },
    errorCorrectionLevel: 'M',
  });
  drawRoundedRect(ctx, 582, 152, 224, 224, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.drawImage(qrCanvas, 582, 152, 224, 224);

  ctx.fillStyle = '#475569';
  ctx.font = '700 12px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SCAN AT ENTRANCE GATE', 694, 405);
  ctx.fillStyle = accent;
  ctx.fillText(opts.ticketCode, 694, 425);
}

export async function downloadBoardingPassPng(opts: BoardingPassOptions): Promise<void> {
  const canvas = document.createElement('canvas');
  await renderBoardingPassCanvas(canvas, opts);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${opts.ticketCode}-boarding-pass.png`;
  a.click();
}

export function downloadEventIcs(opts: {
  eventName: string;
  eventDate: string;
  venue: string;
  ticketCode: string;
}): void {
  const cleanDate = (opts.eventDate || '2026-12-11').replace(/-/g, '');
  const uid = `${opts.ticketCode}-${cleanDate}@gateos.app`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GateOS//Cloud Event OS//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${cleanDate}T080000Z`,
    `DTSTART:${cleanDate}T080000Z`,
    `DTEND:${cleanDate}T160000Z`,
    `SUMMARY:${opts.eventName} (${opts.ticketCode})`,
    `LOCATION:${opts.venue}`,
    `DESCRIPTION:Official GateOS QR Ticket: ${opts.ticketCode}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${opts.ticketCode}-event.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function renderCertificateCanvas(
  canvas: HTMLCanvasElement,
  opts: CertificateCanvasOptions
): Promise<void> {
  const width = 1200;
  const height = 850;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = opts.accentColor || '#BE123C';
  const orgName = opts.organizationName || 'GateOS Official Credential';

  // Crisp Executive Cream/Porcelain Certificate Background
  ctx.fillStyle = '#FCFBF7';
  ctx.fillRect(0, 0, width, height);

  // Outer Navy Frame & Inner Gold/Accent Rule
  ctx.strokeStyle = '#0B1120';
  ctx.lineWidth = 18;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.strokeStyle = '#C69736';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(46, 46, width - 92, height - 92);

  // Top Crest Header Band
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(70, 70, width - 140, 120);
  ctx.fillStyle = accent;
  ctx.fillRect(70, 186, width - 140, 6);

  const logoImg = await loadOptionalImage(opts.logoUrl);
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, 100, 94, 72, 72, 14);
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(100, 94, 72, 72);
    ctx.drawImage(logoImg, 104, 98, 64, 64);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, 100, 94, 72, 72, 14);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 26px Cairo, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RTC', 136, 131);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FBBF24';
  ctx.font = '700 15px Cairo, Inter, sans-serif';
  ctx.fillText(orgName, width / 2, 118);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px Cairo, Inter, sans-serif';
  ctx.fillText('شهادة حضور ومشاركة موثّقة • CERTIFICATE OF ATTENDANCE', width / 2, 162);

  // Body Text
  ctx.fillStyle = '#475569';
  ctx.font = '600 20px Cairo, Inter, sans-serif';
  ctx.fillText('تشهد إدارة الفعالية بأن المشارك / Participant:', width / 2, 266);

  ctx.fillStyle = '#0B1120';
  ctx.font = '800 48px Cairo, Inter, sans-serif';
  ctx.fillText(opts.attendeeName, width / 2, 344);

  // Divider under name
  ctx.strokeStyle = '#C69736';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(280, 368);
  ctx.lineTo(width - 280, 368);
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.font = '600 22px Cairo, Inter, sans-serif';
  ctx.fillText('قد حضر واجتاز فعاليات:', width / 2, 422);

  ctx.fillStyle = accent;
  ctx.font = '800 32px Cairo, Inter, sans-serif';
  ctx.fillText(opts.eventName, width / 2, 474);

  ctx.fillStyle = '#475569';
  ctx.font = '600 18px Cairo, Inter, sans-serif';
  ctx.fillText(`${opts.eventDate}  •  ${opts.venue}`, width / 2, 518);

  if (opts.category || (typeof opts.accreditedHours === 'number' && opts.accreditedHours > 0)) {
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 16px Cairo, Inter, sans-serif';
    const parts: string[] = [];
    if (opts.category) parts.push(`الفئة / Track: ${opts.category}`);
    if (typeof opts.accreditedHours === 'number' && opts.accreditedHours > 0) {
      parts.push(`ساعات الاعتماد / Accredited Hours: ${opts.accreditedHours}h`);
    }
    ctx.fillText(parts.join('  •  '), width / 2, 554);
  }

  // Footer: Signatory Left, Verification QR Right, Crypto Digest Center
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0B1120';
  ctx.font = '800 22px Cairo, Inter, sans-serif';
  ctx.fillText(opts.signatoryName || 'Event Director', 110, 686);
  ctx.fillStyle = '#64748B';
  ctx.font = '600 15px Cairo, Inter, sans-serif';
  ctx.fillText(opts.signatoryTitle || 'Organizing Committee', 110, 714);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(110, 652);
  ctx.lineTo(380, 652);
  ctx.stroke();

  // QR Code pointing to /verify
  const origin =
    opts.verifyBaseUrl ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://resala-rtc-gateos.vercel.app');
  const verifyUrl = `${origin}/verify?code=${encodeURIComponent(opts.serialNumber)}`;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, verifyUrl, {
    width: 148,
    margin: 1,
    color: { dark: '#0B1120', light: '#FFFFFF' },
  });
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(width - 258, 608, 152, 152);
  ctx.strokeStyle = '#CBD5E1';
  ctx.strokeRect(width - 258, 608, 152, 152);
  ctx.drawImage(qrCanvas, width - 256, 610, 148, 148);

  // Crypto Metadata Center
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '700 12px JetBrains Mono, monospace';
  ctx.fillText(`SERIAL: ${opts.serialNumber}`, width / 2, 678);
  ctx.fillText(`SHA-256: ${opts.sha256Hash}`, width / 2, 704);
  ctx.fillStyle = '#059669';
  ctx.fillText('CRYPTOGRAPHICALLY VERIFIED VIA GATEOS', width / 2, 732);
}

export async function generateCertificatePngBlob(opts: CertificateCanvasOptions): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await renderCertificateCanvas(canvas, opts);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render certificate PNG'));
    }, 'image/png');
  });
}

export function buildLinkedInCertUrl(opts: {
  eventName: string;
  organizationName?: string;
  issuedAt?: string;
  serialNumber: string;
  verifyUrl: string;
}): string {
  const d = opts.issuedAt ? new Date(opts.issuedAt) : new Date();
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `${opts.eventName} — Certificate of Attendance`,
    organizationName: opts.organizationName || 'GateOS Event Platform',
    issueYear: String(d.getFullYear()),
    issueMonth: String(d.getMonth() + 1),
    certId: opts.serialNumber,
    certUrl: opts.verifyUrl,
  });
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

export interface SocialAttendingCardOptions {
  organizationName?: string;
  eventName: string;
  eventDate: string;
  eventTime?: string;
  venue: string;
  accentColor?: string;
  logoUrl?: string | null;
  attendeeName: string;
  category?: string;
}

/**
 * Generates a viral 1080x1080 "I'm Attending!" share card.
 * SECURITY: Intentionally omits ticket QR code and serial tokens so screenshots cannot leak entry credentials.
 */
export async function renderSocialAttendingCard(
  canvas: HTMLCanvasElement,
  opts: SocialAttendingCardOptions
): Promise<void> {
  const size = 1080;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = opts.accentColor || '#BE123C';

  // Obsidian Executive Canvas
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural frame
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, size - 96, size - 96);

  ctx.fillStyle = accent;
  ctx.fillRect(48, 48, size - 96, 14);
  ctx.fillRect(48, size - 62, size - 96, 14);

  const logoImg = await loadOptionalImage(opts.logoUrl);
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, 96, 110, 96, 96, 20);
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(96, 110, 96, 96);
    ctx.drawImage(logoImg, 104, 118, 80, 80);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, 96, 110, 96, 96, 20);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px Cairo, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GO', 144, 160);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FBBF24';
  ctx.font = '800 24px Cairo, Inter, sans-serif';
  ctx.fillText("أنا حاضر!  •  I'M ATTENDING", 220, 152);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 22px Cairo, Inter, sans-serif';
  ctx.fillText(opts.eventName.slice(0, 46), 220, 192);

  // Main Center Spotlight Card
  drawRoundedRect(ctx, 96, 270, size - 192, 470, 28);
  ctx.fillStyle = '#131C31';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 24px Cairo, Inter, sans-serif';
  ctx.fillText('CONFIRMED PARTICIPANT  •  مشارك مؤكّد', size / 2, 345);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 58px Cairo, Inter, sans-serif';
  ctx.fillText(opts.attendeeName.slice(0, 28), size / 2, 452);

  const pillText = opts.category || 'مشارك';
  ctx.font = '700 24px Cairo, Inter, sans-serif';
  const pw = Math.min(460, ctx.measureText(pillText).width + 64);
  drawRoundedRect(ctx, size / 2 - pw / 2, 496, pw, 56, 14);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(pillText, size / 2, 533);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 26px Cairo, Inter, sans-serif';
  ctx.fillText(`${opts.eventDate}  •  ${opts.eventTime || '10:00 AM'}`, size / 2, 622);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px Cairo, Inter, sans-serif';
  ctx.fillText(opts.venue.slice(0, 52), size / 2, 668);

  // Footer CTA
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 28px Cairo, Inter, sans-serif';
  ctx.fillText('سجّل مجاناً واحجز مقعدك في الفعالية الآن', size / 2, 848);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 20px Inter, Cairo, sans-serif';
  ctx.fillText(opts.organizationName || 'Powered by GateOS Event OS', size / 2, 916);
}

export async function downloadSocialAttendingCardPng(opts: SocialAttendingCardOptions): Promise<void> {
  const canvas = document.createElement('canvas');
  await renderSocialAttendingCard(canvas, opts);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `attending-${opts.attendeeName.replace(/\s+/g, '-')}.png`;
  a.click();
}

export interface LanyardBadgeOptions {
  eventName: string;
  eventDate: string;
  venue: string;
  accentColor?: string;
  logoUrl?: string | null;
  personName: string;
  roleLabel: string;
  subtitle?: string;
  zoneOrOrg?: string;
  shiftLabel?: string;
  qrValue?: string;
  badgeType: 'STAFF' | 'SPEAKER / VIP';
}

export async function renderLanyardBadgeCanvas(
  canvas: HTMLCanvasElement,
  opts: LanyardBadgeOptions
): Promise<void> {
  const w = 640;
  const h = 960;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = opts.accentColor || '#BE123C';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, 0, w, 250);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 250, w, 10);

  // Lanyard slot cutout
  drawRoundedRect(ctx, w / 2 - 64, 24, 128, 22, 11);
  ctx.fillStyle = '#1E293B';
  ctx.fill();

  const logoImg = await loadOptionalImage(opts.logoUrl);
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, w / 2 - 42, 68, 84, 84, 16);
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(w / 2 - 42, 68, 84, 84);
    ctx.drawImage(logoImg, w / 2 - 38, 72, 76, 76);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, w / 2 - 42, 68, 84, 84, 16);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px Cairo, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RTC', w / 2, 112);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 24px Cairo, Inter, sans-serif';
  ctx.fillText(opts.eventName.slice(0, 34), w / 2, 198);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 16px Cairo, Inter, sans-serif';
  ctx.fillText(opts.eventDate, w / 2, 228);

  // Category/Type Ribbon
  drawRoundedRect(ctx, 110, 294, w - 220, 52, 12);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 22px Inter, Cairo, sans-serif';
  ctx.fillText(opts.badgeType, w / 2, 329);

  // Person Name & Role
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 40px Cairo, Inter, sans-serif';
  ctx.fillText(opts.personName.slice(0, 24), w / 2, 424);

  ctx.fillStyle = accent;
  ctx.font = '700 24px Cairo, Inter, sans-serif';
  ctx.fillText(opts.roleLabel.slice(0, 32), w / 2, 468);

  if (opts.subtitle) {
    ctx.fillStyle = '#475569';
    ctx.font = '600 20px Cairo, Inter, sans-serif';
    ctx.fillText(opts.subtitle.slice(0, 36), w / 2, 508);
  }
  if (opts.zoneOrOrg) {
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 18px Cairo, Inter, sans-serif';
    ctx.fillText(opts.zoneOrOrg.slice(0, 38), w / 2, 550);
  }
  if (opts.shiftLabel) {
    ctx.fillStyle = '#64748B';
    ctx.font = '600 17px Cairo, Inter, sans-serif';
    ctx.fillText(opts.shiftLabel, w / 2, 586);
  }

  if (opts.qrValue) {
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, opts.qrValue, {
      width: 210,
      margin: 1,
      color: { dark: '#0B1120', light: '#FFFFFF' },
    });
    drawRoundedRect(ctx, w / 2 - 115, 636, 230, 230, 16);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.drawImage(qrCanvas, w / 2 - 105, 646, 210, 210);
  }

  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, h - 54, w, 54);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 16px Cairo, Inter, sans-serif';
  ctx.fillText(opts.venue.slice(0, 44), w / 2, h - 20);
}

export async function downloadLanyardBadgePng(
  opts: LanyardBadgeOptions,
  filenamePrefix: string
): Promise<void> {
  const canvas = document.createElement('canvas');
  await renderLanyardBadgeCanvas(canvas, opts);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${opts.personName.replace(/\s+/g, '-')}.png`;
  a.click();
}

export interface SpeakerBannerOptions {
  eventName: string;
  eventDate: string;
  venue: string;
  accentColor?: string;
  logoUrl?: string | null;
  speakerName: string;
  speakerTitle?: string;
  speakerOrg?: string;
  sessionTitle?: string;
  photoUrl?: string | null;
}

export async function downloadSpeakerBannerPng(opts: SpeakerBannerOptions): Promise<void> {
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = opts.accentColor || '#BE123C';
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, size, 18);
  ctx.fillRect(0, size - 18, size, 18);

  const logoImg = await loadOptionalImage(opts.logoUrl);
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, 84, 80, 84, 84, 18);
    ctx.clip();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(84, 80, 84, 84);
    ctx.drawImage(logoImg, 90, 86, 72, 72);
    ctx.restore();
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FBBF24';
  ctx.font = '800 24px Cairo, Inter, sans-serif';
  ctx.fillText('GUEST SPEAKER ANNOUNCEMENT • متحدث رسمي', 190, 118);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 24px Cairo, Inter, sans-serif';
  ctx.fillText(opts.eventName.slice(0, 44), 190, 158);

  // Speaker Photo Frame
  const photo = await loadOptionalImage(opts.photoUrl);
  const cx = size / 2;
  const cy = 390;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 138, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 128, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(cx - 128, cy - 128, 256, 256);
  if (photo) {
    ctx.drawImage(photo, cx - 128, cy - 128, 256, 256);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 68px Cairo, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.speakerName.slice(0, 2).toUpperCase(), cx, cy);
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 50px Cairo, Inter, sans-serif';
  ctx.fillText(opts.speakerName.slice(0, 28), cx, 608);

  if (opts.speakerTitle || opts.speakerOrg) {
    ctx.fillStyle = '#FBBF24';
    ctx.font = '700 26px Cairo, Inter, sans-serif';
    ctx.fillText([opts.speakerTitle, opts.speakerOrg].filter(Boolean).join(' • ').slice(0, 48), cx, 658);
  }

  if (opts.sessionTitle) {
    drawRoundedRect(ctx, 110, 706, size - 220, 108, 20);
    ctx.fillStyle = '#131C31';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 28px Cairo, Inter, sans-serif';
    ctx.fillText(opts.sessionTitle.slice(0, 46), cx, 770);
  }

  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 24px Cairo, Inter, sans-serif';
  ctx.fillText(`${opts.eventDate}  •  ${opts.venue.slice(0, 46)}`, cx, 940);

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `speaker-${opts.speakerName.replace(/\s+/g, '-')}.png`;
  a.click();
}
