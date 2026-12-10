import crypto from 'crypto';

export function signTicket(secret: string, eventId: string, ticketCode: string): string {
  const mac = crypto
    .createHmac('sha256', secret)
    .update(`${eventId}|${ticketCode}`)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();
  return `RTC1|${eventId}|${ticketCode}|${mac}`;
}

export function verifyTicketToken(secret: string, expectedEventId: string, rawToken: string) {
  const parts = rawToken.trim().split('|');
  if (parts.length !== 4 || parts[0] !== 'RTC1') {
    return { ok: false as const, reason: 'Invalid QR format' };
  }
  const [, eventId, ticketCode, providedSig] = parts;
  if (eventId !== expectedEventId) {
    return { ok: false as const, reason: 'Ticket belongs to a different event' };
  }
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${eventId}|${ticketCode}`)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false as const, reason: 'Cryptographic HMAC-SHA256 signature mismatch' };
  }
  return { ok: true as const, eventId, ticketCode };
}

export function computeCertificateDigest(secret: string, serialNumber: string, fullName: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`CERT|${serialNumber}|${fullName}`)
    .digest('hex')
    .slice(0, 24)
    .toUpperCase();
}

function getVaultKey(): Buffer {
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-only-insecure-vault-fallback';
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Encrypt sensitive provider credentials at rest using AES-256-GCM.
 */
export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `encv1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload: string): string {
  if (!payload) return '';
  if (!payload.startsWith('encv1:')) return payload;
  const parts = payload.split(':');
  if (parts.length !== 4) throw new Error('Malformed encrypted credential payload');
  const [, ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getVaultKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
}

export function generateApiKey(): { rawKey: string; prefix: string; hash: string } {
  const random = crypto.randomBytes(24).toString('hex');
  const rawKey = `rtc_live_${random}`;
  return {
    rawKey,
    prefix: rawKey.slice(0, 16),
    hash: hashApiKey(rawKey),
  };
}
