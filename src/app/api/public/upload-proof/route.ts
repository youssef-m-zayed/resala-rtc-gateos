import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSupabase } from '@/lib/supabase';
import { checkRateLimit, getClientIp } from '@/lib/session';

const MAX_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['application/pdf', 'pdf'],
]);

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`proof_upload:${ip}`, 15, 60_000);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'تم تجاوز حد رفع الإيصالات، حاول بعد دقيقة' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'PROOF_FILE_REQUIRED' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
      return NextResponse.json({ error: 'حجم الملف يجب ألا يتجاوز 5 ميجابايت' }, { status: 400 });
    }

    const ext = ALLOWED_MIME.get(file.type.toLowerCase());
    if (!ext) {
      return NextResponse.json(
        { error: 'صيغة الملف غير مدعومة (يرجى رفع PNG أو JPG أو WebP أو PDF)' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safePath = `receipts/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;

    const sb = getAdminSupabase();
    const { error } = await sb.storage.from('payment-proofs').upload(safePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: pubUrl } = sb.storage.from('payment-proofs').getPublicUrl(safePath);

    return NextResponse.json({ ok: true, url: pubUrl.publicUrl, path: safePath }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
