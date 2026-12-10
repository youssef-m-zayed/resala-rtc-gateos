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

  test('Tailwind CSS and fonts are actively applied on /login, /claim, /gate, and /admin', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();

    // 1. Check /login computed styles
    await page.goto('/login');
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    const loginStyles = await page.evaluate(() => {
      const bodyCs = getComputedStyle(document.body);
      const submitBtn = document.querySelector('button[type="submit"]');
      const btnCs = submitBtn ? getComputedStyle(submitBtn) : null;
      const aside = document.querySelector('aside');
      const asideCs = aside ? getComputedStyle(aside) : null;
      const stylesheets = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).length;
      return {
        fontFamily: bodyCs.fontFamily,
        bodyBg: bodyCs.backgroundColor,
        btnBg: btnCs?.backgroundColor,
        btnRadius: btnCs?.borderRadius,
        asideBg: asideCs?.backgroundColor,
        asideDisplay: asideCs?.display,
        stylesheets,
      };
    });
    expect(loginStyles.stylesheets).toBeGreaterThan(0);
    expect(loginStyles.fontFamily.toLowerCase()).toContain('cairo');
    expect(loginStyles.bodyBg).toBe('rgb(246, 248, 251)');
    expect(loginStyles.btnBg).toBe('rgb(190, 18, 60)');
    expect(loginStyles.btnRadius).toBe('12px');
    expect(loginStyles.asideBg).toBe('rgb(11, 17, 32)');
    expect(loginStyles.asideDisplay).toBe('flex');

    // 2. Check /claim computed styles
    await page.goto('/claim');
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    const claimStyles = await page.evaluate(() => {
      const bodyCs = getComputedStyle(document.body);
      const btn = document.querySelector('button[type="submit"]');
      return {
        fontFamily: bodyCs.fontFamily,
        btnBg: btn ? getComputedStyle(btn).backgroundColor : null,
        btnRadius: btn ? getComputedStyle(btn).borderRadius : null,
      };
    });
    expect(claimStyles.fontFamily.toLowerCase()).toContain('cairo');
    expect(claimStyles.btnBg).toBe('rgb(190, 18, 60)');
    expect(claimStyles.btnRadius).toBe('12px');

    // 3. Check /gate computed styles
    await page.goto('/gate');
    await expect(page.locator('button[type="submit"]').first()).toBeVisible();
    const gateStyles = await page.evaluate(() => {
      const main = document.querySelector('main');
      const btn = document.querySelector('button[type="submit"]');
      return {
        fontFamily: getComputedStyle(document.body).fontFamily,
        mainBg: main ? getComputedStyle(main).backgroundColor : null,
        btnBg: btn ? getComputedStyle(btn).backgroundColor : null,
      };
    });
    expect(gateStyles.fontFamily.toLowerCase()).toContain('cairo');
    expect(gateStyles.mainBg).toBe('rgb(11, 17, 32)');
    expect(gateStyles.btnBg).toBe('rgb(190, 18, 60)');

    // 4. Sign in and check /admin sidebar & workspace computed styles
    await page.goto('/login');
    await page.locator('input[type="password"]').fill(ADMIN_CODE);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL('**/admin');
    await expect(page.locator('aside')).toBeVisible();
    const adminStyles = await page.evaluate(() => {
      const aside = document.querySelector('aside');
      const header = document.querySelector('header');
      return {
        fontFamily: getComputedStyle(document.body).fontFamily,
        asideBg: aside ? getComputedStyle(aside).backgroundColor : null,
        headerHeight: header ? getComputedStyle(header).height : null,
      };
    });
    expect(adminStyles.fontFamily.toLowerCase()).toContain('cairo');
    expect(adminStyles.asideBg).toBe('rgb(11, 17, 32)');
    expect(adminStyles.headerHeight).toBe('56px');

    await ctx.close();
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
