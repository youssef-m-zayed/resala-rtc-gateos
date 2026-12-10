import { test, expect } from '@playwright/test';

const ADMIN_CODE = process.env.ADMIN_ACCESS_CODE || 'RTC-ADMIN-2026';
const GATE_PIN = process.env.GATE_PIN || '1234';

test.describe('GateOS Enterprise Cloud Full Lifecycle E2E', () => {
  test('public portals load and health endpoint reports db connected', async ({ page, request }) => {
    const healthRes = await request.get('/api/health');
    expect(healthRes.ok()).toBeTruthy();
    const health = await healthRes.json();
    expect(health.status).toBe('ok');
    expect(health.db).toBe('connected');

    for (const path of ['/', '/claim', '/verify', '/gate', '/projector', '/login']) {
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator('h1')).toBeVisible();
    }
  });

  test('RBAC blocks unauthenticated admin access and isolates gate PIN session', async ({ browser, request }) => {
    // Unauthenticated import must return 401
    const unauthImport = await request.post('/api/attendees/import', {
      data: { csvText: 'Name,Email\nTest,test@example.com' },
    });
    expect(unauthImport.status()).toBe(401);

    // Gate context unlocks with PIN 1234 and is forbidden from /api/admin/overview
    const gateCtx = await browser.newContext();
    const gatePage = await gateCtx.newPage();
    await gatePage.goto('/gate');
    await gatePage.locator('input[type="password"]').fill(GATE_PIN);
    await gatePage.locator('button[type="submit"]').click();
    await expect(gatePage.getByPlaceholder('RTC1|...')).toBeVisible();

    const gateAdminAttempt = await gateCtx.request.get('/api/admin/overview');
    expect(gateAdminAttempt.status()).toBe(403);
    await gateCtx.close();
  });

  test('full lifecycle: Health -> Import -> /claim -> /gate 200/409/403 -> Issue Cert -> /verify Valid -> Revoke -> /verify Revoked', async ({
    browser,
  }) => {
    const runId = Date.now().toString();
    const testPhone = `0109${runId.slice(-7)}`;
    const testEmail = `e2e.${runId}@gateos-test.local`;
    const testName = `E2E Guest ${runId.slice(-4)}`;

    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    let createdAttendeeId = '';

    try {
      // 1. Admin Login via /login UI
      await adminPage.goto('/login');
      await adminPage.locator('input[type="password"]').fill(ADMIN_CODE);
      await adminPage.locator('button[type="submit"]').click();
      await adminPage.waitForURL('**/admin');
      await expect(adminPage.locator('h1')).toBeVisible();

      // Fetch active event metadata
      const overviewRes = await adminCtx.request.get('/api/admin/overview');
      expect(overviewRes.ok()).toBeTruthy();
      const overview = await overviewRes.json();
      expect(overview.event?.id).toBeTruthy();
      const eventId = overview.event.id as string;

      // 2. Import attendee via UTF-8 BOM CSV with +20 phone normalization
      const csvText = `\uFEFFName,Email,Phone,Category,Major\n${testName},${testEmail},+2${testPhone},طالب جامعي,Computer Science`;
      const importRes = await adminCtx.request.post('/api/attendees/import', {
        data: { eventId, csvText },
      });
      expect(importRes.ok()).toBeTruthy();
      const importJson = await importRes.json();
      expect(importJson.imported).toBe(1);

      // Locate created attendee ID for later certificate & cleanup
      const refreshedOverview = await (await adminCtx.request.get('/api/admin/overview')).json();
      const att = refreshedOverview.attendees.find((a: { primary_email: string }) => a.primary_email === testEmail);
      expect(att).toBeTruthy();
      createdAttendeeId = att.id;

      // 3. Claim Boarding Pass on /claim UI using Egyptian 010 phone format
      const publicCtx = await browser.newContext();
      const claimPage = await publicCtx.newPage();
      await claimPage.goto('/claim');
      await claimPage.getByPlaceholder('010xxxxxxxx / name@email.com / RTC-1001').fill(testPhone);
      await claimPage.locator('button[type="submit"]').click();

      const tokenBox = claimPage.getByTestId('claimed-qr-token');
      await expect(tokenBox).toBeVisible({ timeout: 15_000 });
      const qrToken = (await tokenBox.innerText()).trim();
      expect(qrToken.startsWith(`RTC1|${eventId}|`)).toBeTruthy();
      await expect(claimPage.locator('canvas')).toBeVisible();

      // 4. Gate Check-in (200 OK -> 409 Anti-Passback -> 403 Forged)
      const gateCtx = await browser.newContext();
      const gatePage = await gateCtx.newPage();
      await gatePage.goto('/gate');
      await gatePage.locator('input[type="password"]').fill(GATE_PIN);
      await gatePage.locator('button[type="submit"]').click();

      const scanInput = gatePage.getByPlaceholder('RTC1|...');
      await expect(scanInput).toBeVisible();

      // 4a. Valid scan -> 200 OK
      await scanInput.fill(qrToken);
      await gatePage.locator('button[type="submit"]').first().click();
      await expect(gatePage.getByTestId('gate-feedback-ok')).toBeVisible({ timeout: 15_000 });

      // 4b. Duplicate scan -> 409 Anti-Passback
      await scanInput.fill(qrToken);
      await gatePage.locator('button[type="submit"]').first().click();
      await expect(gatePage.getByTestId('gate-feedback-duplicate')).toBeVisible({ timeout: 15_000 });

      // 4c. Forged signature -> 403 Rejected
      await scanInput.fill(`RTC1|${eventId}|${att.ticket_code}|0000000000000000`);
      await gatePage.locator('button[type="submit"]').first().click();
      await expect(gatePage.getByTestId('gate-feedback-error')).toBeVisible({ timeout: 15_000 });
      await gateCtx.close();

      // 5. Issue Certificate -> /verify Valid
      const issueRes = await adminCtx.request.post('/api/certificates/issue', {
        data: { eventId, attendeeId: createdAttendeeId },
      });
      expect(issueRes.ok()).toBeTruthy();
      const issueJson = await issueRes.json();
      const serial = issueJson.certificate?.serial_number as string;
      expect(serial).toBeTruthy();

      const verifyPage = await publicCtx.newPage();
      await verifyPage.goto(`/verify?code=${encodeURIComponent(serial)}`);
      await expect(verifyPage.getByTestId('verify-status-valid')).toBeVisible({ timeout: 15_000 });
      await expect(verifyPage.locator('canvas')).toBeVisible();

      // 6. Revoke Certificate -> /verify Revoked
      const revokeRes = await adminCtx.request.patch('/api/certificates/revoke', {
        data: { serialNumber: serial, status: 'revoked', reason: 'E2E Revocation Check' },
      });
      expect(revokeRes.ok()).toBeTruthy();

      await verifyPage.reload();
      await expect(verifyPage.getByTestId('verify-status-revoked')).toBeVisible({ timeout: 15_000 });
      await publicCtx.close();
    } finally {
      if (createdAttendeeId) {
        await adminCtx.request.delete(`/api/admin/attendees/${createdAttendeeId}`).catch(() => {});
      }
      await adminCtx.close();
    }
  });
});
