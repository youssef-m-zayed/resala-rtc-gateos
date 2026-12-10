export function toAsciiDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[\u200E\u200F\u202A-\u202E]/g, '');
}

export function normalizePhone(raw: string): string {
  const cleaned = toAsciiDigits(String(raw || '')).trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return '';

  const hasPlus = cleaned.startsWith('+');
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return '';

  // Egyptian numbers: +201xxxxxxxxx, 00201xxxxxxxxx, 201xxxxxxxxx, 01xxxxxxxxx, 1[0125]xxxxxxxx
  if (digits.startsWith('00201') && digits.length === 14) {
    return `0${digits.slice(4)}`;
  }
  if (digits.startsWith('201') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith('01') && digits.length === 11) {
    return digits;
  }
  if (/^1[0125]\d{8}$/.test(digits)) {
    return `0${digits}`;
  }

  if (digits.startsWith('00') && digits.length > 6) {
    return `+${digits.slice(2)}`;
  }
  return hasPlus ? `+${digits}` : digits;
}

export function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function splitContacts(raw: string): string[] {
  return String(raw || '')
    .split(/[|,;\n/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface ParsedCsvAttendee {
  name: string;
  email: string;
  phone: string;
  emails: string[];
  phones: string[];
  category: string;
  major: string;
  volunteerInterest: boolean;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseCsvRecords(rawText: string): { headers: string[]; rows: ParsedCsvAttendee[] } {
  const text = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return { headers: [], rows: [] };

  // Split logical rows respecting quotes
  const lines: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      cur += ch;
    } else if (ch === '\n' && !inQuotes) {
      if (cur.trim()) lines.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) lines.push(cur);
  if (lines.length < 2) return { headers: lines[0] ? [lines[0]] : [], rows: [] };

  const first = lines[0];
  const tabCount = (first.match(/\t/g) || []).length;
  const semiCount = (first.match(/;/g) || []).length;
  const commaCount = (first.match(/,/g) || []).length;
  const delimiter = tabCount >= commaCount && tabCount > 0 ? '\t' : semiCount > commaCount ? ';' : ',';

  const headers = splitDelimitedLine(first, delimiter).map((h) => h.replace(/^"|"$/g, '').trim());
  const lowerHeaders = headers.map((h) => h.toLowerCase());

  const findCol = (patterns: RegExp[]) =>
    lowerHeaders.findIndex((h) => patterns.some((rx) => rx.test(h)));

  const nameIdx = findCol([/^(full[_\s]?name|name|الاسم(\s*بالكامل|\s*ثلاثي|\s*رباعي)?|اسم\s*المشارك)$/i, /الاسم|name/i]);
  const emailIdx = findCol([/email|e-mail|البريد|الإيميل|ايميل/i]);
  const phoneIdx = findCol([/phone|mobile|tel|whatsapp|الموبايل|الهاتف|رقم\s*التليفون|واتساب/i]);
  const categoryIdx = findCol([/category|role|attendee[_\s]?type|track|الفئة|الصفة|النوع|التراك/i]);
  const majorIdx = findCol([/major|faculty|university|department|college|التخصص|الكلية|الجامعة|الجهة/i]);
  const volIdx = findCol([/volunteer|تطوع|راغب\s*تطوع/i]);

  const rows: ParsedCsvAttendee[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitDelimitedLine(lines[i], delimiter).map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.every((c) => !c)) continue;

    const rawName = (nameIdx >= 0 ? cols[nameIdx] : cols[1] || cols[0]) || 'مشارك';
    const rawEmailField = emailIdx >= 0 ? cols[emailIdx] : cols.find((c) => c.includes('@')) || '';
    const rawPhoneField = phoneIdx >= 0 ? cols[phoneIdx] : '';

    const emails = Array.from(new Set(splitContacts(rawEmailField).map(normalizeEmail).filter((e) => e.includes('@'))));
    const phones = Array.from(new Set(splitContacts(rawPhoneField).map(normalizePhone).filter((p) => p.length >= 8)));

    const rawVol = volIdx >= 0 ? cols[volIdx] : '';
    const volunteerInterest = /^(yes|true|1|نعم|أرغب|مهتم|موافق)/i.test(rawVol);

    rows.push({
      name: rawName || 'مشارك',
      email: emails[0] || '',
      phone: phones[0] || '',
      emails,
      phones,
      category: (categoryIdx >= 0 && cols[categoryIdx]) ? cols[categoryIdx] : 'طالب جامعي',
      major: (majorIdx >= 0 && cols[majorIdx]) ? cols[majorIdx] : '',
      volunteerInterest,
    });
  }

  return { headers, rows };
}
