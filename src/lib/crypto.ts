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
