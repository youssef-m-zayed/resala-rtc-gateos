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

    for (const path of ['/', '/signup', '/register', '/claim', '/verify', '/live', '/feedback', '/network', '/gate', '/projector', '/login']) {
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator('h1')).toBeVisible();
      const bodyText = await page.locator('body').innerText();
      expect(bodyText).not.toMatch(/[▯□\u25AF\u25A1]/);
    }

    // Verify rebranded showcase hero, interactive playground, and OpenGraph preview metadata
    await page.goto('/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-cover\.jpg/);
    await page.getByRole('button', { name: /Gate Scanner|ماسح البوابة/ }).click();
    await expect(page.getByText(/Entry Authorized|دخول مُعتمد/)).toBeVisible();
    await page.getByRole('button', { name: /Event Bus|محرك Event Bus/ }).click();
    await expect(page.getByText(/Domain Event Emitted: order\.paid/)).toBeVisible();

    // /projector hides attendance counts by default
    await page.goto('/projector');
    await expect(page.getByTestId('projector-counts-card')).toHaveCount(0);
    const projState = await (await request.get('/api/projector/state')).json();
    expect(projState.showCounts).toBe(false);
    expect(projState.totalCheckedIn).toBeNull();
  });

  test('Tailwind CSS and fonts are actively applied on /login, /claim, /gate, and /admin', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();

    // 1. Check /login defaults to Email + Password, shows Forgot Password, and no hardcoded secret in Admin Key placeholder
    await page.goto('/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /Forgot password|نسيت كلمة المرور/ })).toBeVisible();
    await page.getByRole('button', { name: /Admin Key|رمز الإدارة/ }).click();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
    const loginPlaceholder = await page.locator('input[type="password"]').getAttribute('placeholder');
    expect(loginPlaceholder || '').not.toContain('RTC-ADMIN-2026');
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
    expect(loginStyles.fontFamily.toLowerCase()).toContain('ibm plex sans arabic');
    expect(loginStyles.bodyBg).toBe('rgb(245, 245, 247)');
    expect(loginStyles.btnBg).toBe('rgb(0, 113, 227)');
    expect(loginStyles.btnRadius).toBe('12px');
    expect(loginStyles.asideBg).toBe('rgb(29, 29, 31)');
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
    expect(claimStyles.fontFamily.toLowerCase()).toContain('ibm plex sans arabic');
    expect(claimStyles.btnBg).toBe('rgb(0, 113, 227)');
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
    expect(gateStyles.fontFamily.toLowerCase()).toContain('ibm plex sans arabic');
    expect(gateStyles.mainBg).toBe('rgb(29, 29, 31)');
    expect(gateStyles.btnBg).toBe('rgb(0, 113, 227)');

    // 4. Sign in via Admin Key tab and check /admin sidebar & workspace computed styles
    await page.goto('/login?tab=code');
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
    expect(adminStyles.fontFamily.toLowerCase()).toContain('ibm plex sans arabic');
    expect(adminStyles.asideBg).toBe('rgb(29, 29, 31)');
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
    const gateBulkAttempt = await gateCtx.request.post('/api/tickets/dispatch-bulk', {
      data: { campaignId: 'test' },
    });
    expect(gateBulkAttempt.status()).toBe(403);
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
      // 1. Admin Login via /login UI (Admin Key tab)
      await adminPage.goto('/login?tab=code');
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

      // 3. Claim Boarding Pass on /claim UI with 2FA protection & Viral Card without QR
      const publicCtx = await browser.newContext();
      const claimPage = await publicCtx.newPage();
      await claimPage.goto('/claim');
      await claimPage.getByPlaceholder('010xxxxxxxx / name@email.com / RTC-1001').fill(testPhone);
      await claimPage.locator('input').nth(1).fill('WrongVerifier');
      await claimPage.locator('button[type="submit"]').click();
      await expect(claimPage.locator('[role="alert"]')).toBeVisible({ timeout: 10_000 });
      await expect(claimPage.getByTestId('claimed-qr-token')).toHaveCount(0);

      await claimPage.locator('input').nth(1).fill(testPhone.slice(-4));
      await claimPage.locator('button[type="submit"]').click();

      const tokenBox = claimPage.getByTestId('claimed-qr-token');
      await expect(tokenBox).toBeVisible({ timeout: 15_000 });
      const qrToken = (await tokenBox.innerText()).trim();
      expect(qrToken.startsWith(`RTC1|${eventId}|`)).toBeTruthy();
      await expect(claimPage.locator('canvas')).toHaveCount(2);

      // Viral "I'm Attending" section must NOT contain raw ticket QR token
      const viralSection = claimPage.getByTestId('viral-attending-section');
      await expect(viralSection).toBeVisible();
      const viralText = await viralSection.innerText();
      expect(viralText).not.toContain('RTC1|');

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

      // 4d. Forgot-Ticket Lookup confirms check-in status
      const lookupRes = await gateCtx.request.get(
        `/api/gate/lookup?eventId=${encodeURIComponent(eventId)}&q=${encodeURIComponent(testPhone.slice(-6))}`
      );
      expect(lookupRes.ok()).toBeTruthy();
      const lookupJson = await lookupRes.json();
      expect(lookupJson.attendees.some((a: { id: string; checkedIn: boolean }) => a.id === createdAttendeeId && a.checkedIn)).toBeTruthy();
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

  test('deep enterprise architecture: Multi-Event, Sender Pool, Bulk Campaign Queue, CRM Actions, RBAC Team, API Keys v1, and /register', async ({
    browser,
  }) => {
    const runId = Date.now().toString();
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();

    let manualAttendeeId = '';
    let regAttendeeId = '';
    let senderId = '';
    let campaignId = '';
    let memberId = '';
    let apiKeyId = '';

    try {
      await adminPage.goto('/login?tab=code');
      await adminPage.locator('input[type="password"]').fill(ADMIN_CODE);
      await adminPage.locator('button[type="submit"]').click();
      await adminPage.waitForURL('**/admin');
      await expect(adminPage.locator('aside')).toBeVisible();

      const ovRes = await adminCtx.request.get('/api/admin/overview');
      expect(ovRes.ok()).toBeTruthy();
      const ov = await ovRes.json();
      expect(Array.isArray(ov.events)).toBeTruthy();
      expect(ov.events.length).toBeGreaterThanOrEqual(1);
      expect(ov.stats?.emailStats).toBeTruthy();
      const eventId = ov.event.id as string;

      // 1. Add attendee manually via CRM + verify bulk tag
      const addRes = await adminCtx.request.post('/api/admin/attendees', {
        data: {
          eventId,
          fullName: `Deep E2E ${runId.slice(-4)}`,
          email: `deep.${runId}@example.com`,
          phone: `0119${runId.slice(-7)}`,
          category: 'طالب جامعي',
          notes: 'E2E VIP Follow-up',
          volunteerInterest: true,
        },
      });
      expect(addRes.status()).toBe(201);
      const addJson = await addRes.json();
      manualAttendeeId = addJson.attendee.id;

      const bulkTagRes = await adminCtx.request.post('/api/admin/attendees/bulk', {
        data: { action: 'add_tag', attendeeIds: [manualAttendeeId], tag: 'e2e_verified' },
      });
      expect(bulkTagRes.ok()).toBeTruthy();

      // 2. Test Encrypted Sender Pool CRUD (AES-GCM, never leaks secret back)
      const senderRes = await adminCtx.request.post('/api/admin/email-senders', {
        data: {
          label: `E2E Disabled Test Sender ${runId.slice(-4)}`,
          provider: 'smtp_gmail',
          fromName: 'GateOS E2E',
          fromEmail: `sender.${runId}@gmail.com`,
          smtpPass: 'abcd efgh ijkl mnop',
          dailyLimit: 450,
        },
      });
      expect(senderRes.status()).toBe(201);
      const senderJson = await senderRes.json();
      senderId = senderJson.sender.id;

      // Pause sender immediately so test doesn't wait on fake SMTP network handshake
      const pauseSenderRes = await adminCtx.request.patch('/api/admin/email-senders', {
        data: { id: senderId, active: false },
      });
      expect(pauseSenderRes.ok()).toBeTruthy();

      const sendersListRes = await adminCtx.request.get('/api/admin/email-senders');
      expect(sendersListRes.ok()).toBeTruthy();
      const sendersList = await sendersListRes.json();
      const rawText = JSON.stringify(sendersList);
      expect(rawText).not.toContain('abcd efgh ijkl mnop');

      // 3. Test Bulk Email Campaign Creation & Chunked Execution
      const campRes = await adminCtx.request.post('/api/admin/campaigns', {
        data: {
          eventId,
          title: `E2E Bulk ${runId.slice(-4)}`,
          templateType: 'ticket',
          audienceFilter: 'selected_ids',
          attendeeIds: [manualAttendeeId],
        },
      });
      expect(campRes.status()).toBe(201);
      const campJson = await campRes.json();
      campaignId = campJson.campaign.id;
      expect(campJson.queuedCount).toBe(1);

      const chunkRes = await adminCtx.request.post('/api/tickets/dispatch-bulk', {
        data: { campaignId, batchSize: 5 },
      });
      expect(chunkRes.ok()).toBeTruthy();
      const chunkJson = await chunkRes.json();
      expect(chunkJson.chunkProcessed).toBe(1);
      expect(chunkJson.remainingCount).toBe(0);

      // 4. Test RBAC Team Member + API Key + /api/v1/attendees
      const teamRes = await adminCtx.request.post('/api/admin/team', {
        data: {
          fullName: 'E2E Gate Officer',
          email: `staff.${runId}@gateos.test`,
          role: 'gate_staff',
        },
      });
      expect(teamRes.status()).toBe(201);
      memberId = (await teamRes.json()).member.id;

      const keyRes = await adminCtx.request.post('/api/admin/api-keys', {
        data: { name: `E2E Key ${runId.slice(-4)}` },
      });
      expect(keyRes.status()).toBe(201);
      const keyJson = await keyRes.json();
      apiKeyId = keyJson.apiKey.id;
      expect(String(keyJson.rawKey).startsWith('rtc_live_')).toBeTruthy();

      const v1Res = await adminCtx.request.get('/api/v1/attendees?limit=5', {
        headers: { 'x-api-key': keyJson.rawKey },
      });
      expect(v1Res.ok()).toBeTruthy();

      // 5. Test /register Public Portal UI + Command Palette Ctrl+K in /admin
      const pubCtx = await browser.newContext();
      const regPage = await pubCtx.newPage();
      await regPage.goto('/register');
      await regPage.locator('input').nth(0).fill(`Public Reg ${runId.slice(-4)}`);
      await regPage.locator('input').nth(1).fill(`0129${runId.slice(-7)}`);
      await regPage.locator('input[type="email"]').fill(`pub.${runId}@example.com`);
      await regPage.locator('button[type="submit"]').click();
      await expect(regPage.getByTestId('registered-qr-token')).toBeVisible({ timeout: 15_000 });
      await pubCtx.close();

      const ovAfterReg = await (await adminCtx.request.get('/api/admin/overview')).json();
      const regAtt = ovAfterReg.attendees.find((a: { primary_email: string }) => a.primary_email === `pub.${runId}@example.com`);
      if (regAtt) regAttendeeId = regAtt.id;

      // Verify UI tabs switch cleanly and Ctrl+K command palette opens
      await adminPage.keyboard.press('Control+k');
      await expect(adminPage.getByPlaceholder(/Search attendee|ابحث عن مشارك/)).toBeVisible();
      await adminPage.keyboard.press('Escape');
    } finally {
      if (campaignId) await adminCtx.request.delete(`/api/admin/campaigns?id=${campaignId}`).catch(() => {});
      if (senderId) await adminCtx.request.delete(`/api/admin/email-senders?id=${senderId}`).catch(() => {});
      if (memberId) await adminCtx.request.delete(`/api/admin/team?id=${memberId}`).catch(() => {});
      if (apiKeyId) await adminCtx.request.delete(`/api/admin/api-keys?id=${apiKeyId}`).catch(() => {});
      if (manualAttendeeId) await adminCtx.request.delete(`/api/admin/attendees/${manualAttendeeId}`).catch(() => {});
      if (regAttendeeId) await adminCtx.request.delete(`/api/admin/attendees/${regAttendeeId}`).catch(() => {});
      await adminCtx.close();
    }
  });

  test('Wave A: Organizer /staff workspace, /speaker/[token] self-service portal, and Gate PIN Lock isolation', async ({
    browser,
  }) => {
    const runId = Date.now().toString();
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();

    let organizerId = '';
    let speakerId = '';
    const staffEmail = `org.e2e.${runId}@gateos.test`;
    const staffPin = '776655';

    try {
      await adminPage.goto('/login?tab=code');
      await adminPage.locator('input[type="password"]').fill(ADMIN_CODE);
      await adminPage.locator('button[type="submit"]').click();
      await adminPage.waitForURL('**/admin');

      const ov = await (await adminCtx.request.get('/api/admin/overview')).json();
      const eventId = ov.event.id as string;

      // 1. Create Personal Organizer Account -> Login to /staff -> Shift Check-in + RBAC Check
      const teamRes = await adminCtx.request.post('/api/admin/team', {
        data: {
          fullName: `PR Coord ${runId.slice(-4)}`,
          email: staffEmail,
          role: 'pr_coordinator',
          committee: 'PR Team',
          assignedZone: 'Speaker Lounge',
          shiftStart: '09:00',
          shiftEnd: '17:00',
          personalPin: staffPin,
        },
      });
      expect(teamRes.status()).toBe(201);
      organizerId = (await teamRes.json()).member.id;

      const staffCtx = await browser.newContext();
      const staffPage = await staffCtx.newPage();
      await staffPage.goto('/login');
      await expect(staffPage.locator('input[type="email"]')).toBeVisible();
      await staffPage.locator('input[type="email"]').fill(staffEmail);
      await staffPage.locator('input[type="password"]').fill(staffPin);
      await staffPage.locator('button[type="submit"]').click();
      await staffPage.waitForURL('**/staff');
      await expect(staffPage.locator('body')).toContainText(`PR Coord ${runId.slice(-4)}`);

      // Staff cannot read Super Admin full overview, CAN access scoped PR API
      expect((await staffCtx.request.get('/api/admin/overview')).status()).toBe(403);
      expect((await staffCtx.request.get('/api/admin/pr')).ok()).toBeTruthy();
      await staffCtx.close();

      // 2. Create Speaker via PR API -> Self-Service Portal /speaker/[token]
      const spRes = await adminCtx.request.post('/api/admin/pr', {
        data: {
          eventId,
          kind: 'speaker',
          fullName: `Dr. E2E Speaker ${runId.slice(-4)}`,
          title: 'Engineering Director',
          organizationName: 'Nexus Tech',
          assignedPrName: 'Sara PR',
        },
      });
      expect(spRes.status()).toBe(201);
      const spJson = await spRes.json();
      speakerId = spJson.speaker.id;
      const selfToken = spJson.speaker.self_service_token as string;
      expect(selfToken).toBeTruthy();

      const spCtx = await browser.newContext();
      const spPage = await spCtx.newPage();
      await spPage.goto(`/speaker/${selfToken}`);
      await expect(spPage.locator('h1')).toBeVisible();
      await expect(spPage.locator('input').first()).toHaveValue(`Dr. E2E Speaker ${runId.slice(-4)}`);
      const spPatch = await spCtx.request.patch(`/api/speaker/${selfToken}`, {
        data: {
          bio: 'Updated self-service bio via E2E',
          slides_url: 'https://example.com/slides.pdf',
          tech_requirements: 'Dual HDMI + Handheld Mic',
        },
      });
      expect(spPatch.ok()).toBeTruthy();
      const spUpdated = await spPatch.json();
      expect(spUpdated.speaker.status).toBe('slides_received');
      await spPage.getByRole('button', { name: /Notify Backstage I Arrived|أؤكد وصولي للقاعة الآن/ }).click();
      await expect(spPage.getByRole('button', { name: /Arrived at Venue|تم تأكيد وصولك/ })).toBeVisible({ timeout: 10_000 });
      await spCtx.close();

      // 3. Admin session locking /gate respects GATE_LOCKED_COOKIE
      await adminPage.goto('/gate');
      await expect(adminPage.getByPlaceholder('RTC1|...')).toBeVisible();
      await adminPage.getByRole('button', { name: /Lock|قفل PIN/ }).click();
      await expect(adminPage.locator('input[type="password"]')).toBeVisible({ timeout: 10_000 });
      await adminPage.reload();
      await expect(adminPage.locator('input[type="password"]')).toBeVisible({ timeout: 10_000 });
      const lockStatus = await adminCtx.request.get('/api/auth/gate-pin');
      expect(lockStatus.status()).toBe(401);
    } finally {
      if (speakerId) await adminCtx.request.delete(`/api/admin/pr?kind=speaker&id=${speakerId}`).catch(() => {});
      if (organizerId) await adminCtx.request.delete(`/api/admin/team?id=${organizerId}`).catch(() => {});
      await adminCtx.close();
    }
  });

  test('Wave B: Operations Room (tasks/budget/incidents/debrief), /live Q&A <-> Projector, /feedback -> Cert unlock, and /admin/report', async ({
    browser,
  }) => {
    const runId = Date.now().toString();
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();

    let taskId = '';
    let budgetId = '';
    let incidentId = '';
    let questionId = '';
    let fbAttendeeId = '';
    let eventId = '';
    let prevDebrief: { went_well?: string | null; to_improve?: string | null; action_items?: string | null } | null = null;

    try {
      await adminPage.goto('/login?tab=code');
      await adminPage.locator('input[type="password"]').fill(ADMIN_CODE);
      await adminPage.locator('button[type="submit"]').click();
      await adminPage.waitForURL('**/admin');

      const ov = await (await adminCtx.request.get('/api/admin/overview')).json();
      eventId = ov.event.id as string;
      const prevOps = await (await adminCtx.request.get(`/api/admin/ops?eventId=${encodeURIComponent(eventId)}`)).json();
      prevDebrief = prevOps.debrief || null;

      // 1. Operations Room API + UI tab
      const tRes = await adminCtx.request.post('/api/admin/ops', {
        data: { kind: 'task', eventId, committee: 'Logistics', title: `E2E Stage Mic Check ${runId.slice(-4)}`, priority: 'high' },
      });
      expect(tRes.status()).toBe(201);
      taskId = (await tRes.json()).task.id;

      const bRes = await adminCtx.request.post('/api/admin/ops', {
        data: { kind: 'budget', eventId, category: 'AV', itemName: `E2E Audio Rental ${runId.slice(-4)}`, plannedAmount: 3000, actualAmount: 2500, status: 'paid' },
      });
      expect(bRes.status()).toBe(201);
      budgetId = (await bRes.json()).item.id;

      const incRes = await adminCtx.request.post('/api/admin/ops', {
        data: { kind: 'incident', eventId, zone: 'Gate 1', severity: 'urgent', description: `E2E Scanner Battery Low ${runId.slice(-4)}` },
      });
      expect(incRes.status()).toBe(201);
      incidentId = (await incRes.json()).incident.id;

      const debriefRes = await adminCtx.request.post('/api/admin/ops', {
        data: { kind: 'debrief', eventId, wentWell: 'Smooth QR Flow', toImprove: 'Earlier soundcheck', actionItems: 'Prepare spare chargers' },
      });
      expect(debriefRes.ok()).toBeTruthy();

      await adminPage.getByRole('button', { name: /Operations & Logistics|غرفة العمليات واللوجستيات/ }).click();
      await expect(adminPage.locator('body')).toContainText(`E2E Stage Mic Check ${runId.slice(-4)}`, { timeout: 10_000 });
      await expect(adminPage.locator('body')).toContainText(`E2E Audio Rental ${runId.slice(-4)}`);

      // 2. Audience Live Q&A /live -> Admin Feature -> Visible on /projector state
      const pubCtx = await browser.newContext();
      const livePage = await pubCtx.newPage();
      await livePage.goto('/live');
      await livePage.locator('input').first().fill(`Audience ${runId.slice(-4)}`);
      await livePage.locator('textarea').first().fill(`E2E Live Question ${runId.slice(-4)}?`);
      await livePage.locator('button[type="submit"]').click();
      await expect(livePage.locator('body')).toContainText(/Question received|تم استلام سؤالك/, { timeout: 10_000 });

      const modList = await (await adminCtx.request.get(`/api/public/live?eventId=${eventId}&includeAll=1`)).json();
      const targetQ = (modList.questions || []).find((q: { question: string }) => q.question.includes(runId.slice(-4)));
      expect(targetQ).toBeTruthy();
      questionId = targetQ.id;

      const featRes = await adminCtx.request.patch('/api/public/live', {
        data: { id: questionId, status: 'featured' },
      });
      expect(featRes.ok()).toBeTruthy();

      await livePage.reload();
      await expect(livePage.getByTestId(`live-question-${questionId}`)).toBeVisible();
      const projAfterQ = await (await pubCtx.request.get('/api/projector/state')).json();
      expect(projAfterQ.showCounts).toBe(false);
      expect(projAfterQ.featuredQuestion?.id).toBe(questionId);

      // 3. Feedback -> Save NPS + Reveal Verified Certificate Link
      const fbPhone = `0108${runId.slice(-7)}`;
      const fbAttRes = await adminCtx.request.post('/api/admin/attendees', {
        data: { eventId, fullName: `Feedback Guest ${runId.slice(-4)}`, phone: fbPhone, category: 'طالب جامعي', volunteerInterest: true },
      });
      expect(fbAttRes.status()).toBe(201);
      fbAttendeeId = (await fbAttRes.json()).attendee.id;

      const fbCertRes = await adminCtx.request.post('/api/certificates/issue', {
        data: { eventId, attendeeId: fbAttendeeId, overrideReason: 'E2E Feedback Unlock' },
      });
      expect(fbCertRes.ok()).toBeTruthy();
      const fbSerial = (await fbCertRes.json()).certificate.serial_number as string;

      const fbPage = await pubCtx.newPage();
      await fbPage.goto('/feedback');
      await fbPage.locator('input').first().fill(fbPhone);
      await fbPage.getByTestId('feedback-star-5').click();
      await fbPage.locator('textarea').fill('Great organization and fast check-in!');
      await fbPage.locator('button[type="submit"]').click();
      await expect(fbPage.getByTestId('feedback-success')).toBeVisible({ timeout: 10_000 });
      await expect(fbPage.getByTestId('feedback-success')).toContainText(fbSerial);
      await pubCtx.close();

      // 4. Printable Executive Report /admin/report
      await adminPage.goto(`/admin/report?eventId=${encodeURIComponent(eventId)}`);
      await expect(adminPage.getByTestId('print-report-btn')).toBeVisible({ timeout: 15_000 });
      const reportText = await adminPage.locator('body').innerText();
      expect(reportText).not.toMatch(/[▯□\u25AF\u25A1]/);
      expect(reportText).toContain('Smooth QR Flow');
    } finally {
      if (taskId) await adminCtx.request.delete(`/api/admin/ops?kind=task&id=${taskId}`).catch(() => {});
      if (budgetId) await adminCtx.request.delete(`/api/admin/ops?kind=budget&id=${budgetId}`).catch(() => {});
      if (incidentId) await adminCtx.request.delete(`/api/admin/ops?kind=incident&id=${incidentId}`).catch(() => {});
      if (questionId) await adminCtx.request.delete(`/api/public/live?id=${questionId}`).catch(() => {});
      if (fbAttendeeId) await adminCtx.request.delete(`/api/admin/attendees/${fbAttendeeId}`).catch(() => {});
      await adminCtx.request
        .post('/api/admin/ops', {
          data: {
            kind: 'debrief',
            wentWell: prevDebrief?.went_well || '',
            toImprove: prevDebrief?.to_improve || '',
            actionItems: prevDebrief?.action_items || '',
          },
        })
        .catch(() => {});
      await adminCtx.close();
    }
  });

  test('SaaS Waves 1-3: /signup tenant -> /[org]/[event] -> Paid Tier + Promo + InstaPay Approval -> /pass & /network -> /exhibitor -> /gate Sessions IN/OUT -> CME Cert -> BI & Cron', async ({
    browser,
    request,
  }) => {
    test.setTimeout(60_000);
    const runId = Date.now().toString();
    const orgSlug = `acme-e2e-${runId.slice(-6)}`;
    const orgEmail = `founder.${runId}@acme-e2e.test`;
    const orgPass = `Pass!${runId.slice(-4)}`;

    // Cron endpoint must block unauthenticated requests
    expect((await request.get('/api/cron/reminders')).status()).toBe(401);

    const orgCtx = await browser.newContext();
    const orgPage = await orgCtx.newPage();

    try {
      // 1. Self-service Org Signup (/signup) -> lands directly on /admin scoped to new tenant
      await orgPage.goto('/signup');
      await orgPage.locator('input').nth(0).fill(`Acme Summits ${runId.slice(-4)}`);
      await orgPage.locator('input').nth(1).fill(orgSlug);
      await orgPage.locator('input').nth(2).fill('Founder E2E');
      await orgPage.locator('input[type="email"]').fill(orgEmail);
      await orgPage.locator('input[type="password"]').fill(orgPass);
      await orgPage.locator('button[type="submit"]').click();
      await orgPage.waitForURL('**/admin', { timeout: 20_000 });

      const ovRes = await orgCtx.request.get('/api/admin/overview');
      expect(ovRes.ok()).toBeTruthy();
      const ov = await ovRes.json();
      expect(ov.organization.slug).toBe(orgSlug);
      const eventId = ov.event.id as string;
      const eventSlug = ov.event.slug as string;

      // Verify Multi-Tenant white-label page /[orgSlug]/[eventSlug] & enable networking + InstaPay handle
      await orgCtx.request.patch('/api/admin/event', {
        data: {
          eventId,
          networking_enabled: true,
          instapay_handle: 'acme@instapay',
        },
      });

      const pubCtx = await browser.newContext();
      const tenantPage = await pubCtx.newPage();
      await tenantPage.goto(`/${orgSlug}/${eventSlug}`);
      await expect(tenantPage.locator('h1')).toContainText(`Acme Summits ${runId.slice(-4)}`, { timeout: 15_000 });

      // 2. Finance: Create Paid Tier (500 EGP) + 50% Promo Code (SAVE50) + Workshop Session + Sponsor
      const spRes = await orgCtx.request.post('/api/admin/pr', {
        data: { eventId, kind: 'sponsor', name: `SponsorHub ${runId.slice(-4)}`, tier: 'platinum' },
      });
      expect(spRes.status()).toBe(201);
      const sponsorId = (await spRes.json()).sponsor.id as string;

      const agRes = await orgCtx.request.post('/api/admin/pr', {
        data: { eventId, kind: 'agenda', title: 'CME Hands-on AI Workshop', startTime: '11:00 AM', endTime: '01:00 PM', hall: 'Lab B' },
      });
      expect(agRes.status()).toBe(201);
      const agendaItemId = (await agRes.json()).agendaItem.id as string;

      const tierRes = await orgCtx.request.post('/api/admin/commerce', {
        data: {
          kind: 'tier',
          eventId,
          name: 'VIP Summit Pass',
          priceEgp: 500,
          quota: 100,
          allowedSessions: [agendaItemId],
        },
      });
      expect(tierRes.status()).toBe(201);
      const vipTierId = (await tierRes.json()).tier.id as string;

      const promoRes = await orgCtx.request.post('/api/admin/commerce', {
        data: { kind: 'promo', eventId, code: 'SAVE50', discountType: 'percent', discountValue: 50, maxUses: 20 },
      });
      expect(promoRes.status()).toBe(201);

      // 3. Checkout with Promo SAVE50 (500 -> 250 EGP) + InstaPay Proof + Networking Opt-in
      const quoteRes = await pubCtx.request.get(
        `/api/public/checkout?event=${encodeURIComponent(eventSlug)}&org=${encodeURIComponent(orgSlug)}&tierId=${vipTierId}&promoCode=SAVE50`
      );
      expect(quoteRes.ok()).toBeTruthy();
      const quote = await quoteRes.json();
      expect(quote.totalCents).toBe(25000);

      const orderRes = await pubCtx.request.post('/api/public/checkout', {
        data: {
          eventId,
          orgSlug,
          tierId: vipTierId,
          promoCode: 'SAVE50',
          fullName: `Buyer E2E ${runId.slice(-4)}`,
          phone: `0107${runId.slice(-7)}`,
          email: `buyer.${runId}@acme-e2e.test`,
          paymentMethod: 'instapay',
          paymentReference: `IPA-${runId.slice(-6)}`,
          networkingOptIn: true,
          networkingHeadline: 'Staff Architect',
          networkingCompany: 'Acme Corp',
        },
      });
      expect(orderRes.status()).toBe(201);
      const orderJson = await orderRes.json();
      expect(orderJson.status).toBe('pending_review');

      // 4. Admin Approves Order in Finance -> Auto-provisions Attendee, Pass Token, Invoice HTML
      const approveRes = await orgCtx.request.patch('/api/admin/commerce', {
        data: { kind: 'order', id: orderJson.order.id, action: 'approve' },
      });
      expect(approveRes.ok()).toBeTruthy();
      const approveJson = await approveRes.json();
      expect(approveJson.attendee?.id).toBeTruthy();
      expect(approveJson.passUrl).toBeTruthy();
      expect(approveJson.invoiceHtml).toContain('250 EGP');

      // 5. Smart Wallet Pass /pass/[token] + Opt-In Networking /network (Zero PII leak)
      const passPage = await pubCtx.newPage();
      await passPage.goto(approveJson.passUrl);
      await expect(passPage.getByTestId('smart-wallet-pass')).toBeVisible({ timeout: 15_000 });
      await expect(passPage.getByTestId('smart-wallet-pass')).toContainText(`Buyer E2E ${runId.slice(-4)}`);

      const netRes = await pubCtx.request.get(`/api/public/network?org=${encodeURIComponent(orgSlug)}&event=${encodeURIComponent(eventSlug)}`);
      expect(netRes.ok()).toBeTruthy();
      const netJson = await netRes.json();
      const netRaw = JSON.stringify(netJson.attendees);
      expect(netRaw).toContain(`Buyer E2E ${runId.slice(-4)}`);
      expect(netRaw).not.toContain(`buyer.${runId}@acme-e2e.test`);
      expect(netRaw).not.toContain(`0107${runId.slice(-7)}`);

      // 6. Verify unauthenticated /exhibitor redirects cleanly to /login, then test Sponsor-linked Exhibitor UI + CSV Export
      const unauthExhPage = await pubCtx.newPage();
      await unauthExhPage.goto('/exhibitor');
      await unauthExhPage.waitForURL('**/login**', { timeout: 10_000 });
      await unauthExhPage.close();

      // Create sponsor-bound Exhibitor account via Team Hub -> login via /login -> lands on /exhibitor!
      const exhEmail = `booth.${runId}@acme-e2e.test`;
      const exhPass = 'BoothPass2026!';
      const adminHubPage = await orgCtx.newPage();
      await adminHubPage.goto('/admin');
      await expect(adminHubPage.getByText(/Connected Role Accounts|شبكة الحسابات والبوابات/)).toBeVisible({ timeout: 15_000 });
      await adminHubPage.locator('aside').getByRole('button', { name: /Team, Sponsors|الفريق والحسابات/ }).click();
      await expect(adminHubPage.getByRole('button', { name: /Create Login|تفعيل حساب البوث/ }).first()).toBeVisible({ timeout: 10_000 });
      await adminHubPage.close();

      const createExh = await orgCtx.request.post('/api/admin/team', {
        data: {
          fullName: `Booth Rep ${runId.slice(-4)}`,
          email: exhEmail,
          role: 'exhibitor',
          sponsorId,
          password: exhPass,
        },
      });
      expect(createExh.status()).toBe(201);

      const exhCtx = await browser.newContext();
      const exhPage = await exhCtx.newPage();
      await exhPage.goto('/login');
      await exhPage.locator('input[type="email"]').fill(exhEmail);
      await exhPage.locator('input[type="password"]').fill(exhPass);
      await exhPage.locator('button[type="submit"]').click();
      await exhPage.waitForURL('**/exhibitor', { timeout: 15_000 });
      const qrToken = approveJson.qrToken as string;
      await exhPage.getByPlaceholder(/RTC1\|/).fill(qrToken);
      await exhPage.locator('textarea').fill('Hot enterprise lead from UI');
      await exhPage.locator('button[type="submit"]').click();
      await expect(exhPage.getByTestId('exhibitor-lead-saved')).toBeVisible({ timeout: 15_000 });
      await exhCtx.close();

      const csvRes = await orgCtx.request.get(`/api/exhibitor/leads?eventId=${eventId}&format=csv`);
      expect(csvRes.ok()).toBeTruthy();
      expect(await csvRes.text()).toContain(`Buyer E2E ${runId.slice(-4)}`);

      // 7. Wave 2 Multi-Session Workshop IN/OUT via /gate UI + CME Accredited Hours on /verify
      const orgGatePage = await orgCtx.newPage();
      await orgGatePage.goto('/gate');
      await orgGatePage.getByRole('button', { name: /Sessions IN\/OUT|الورش والجلسات/ }).click();
      await expect(orgGatePage.locator('select').nth(1)).toContainText('CME Hands-on AI Workshop', { timeout: 10_000 });
      await orgGatePage.getByPlaceholder('RTC1|...').fill(qrToken);
      await orgGatePage.locator('button[type="submit"]').first().click();
      await expect(orgGatePage.getByTestId('gate-feedback-ok')).toBeVisible({ timeout: 15_000 });

      // Record OUT scan after workshop & verify CME hours
      const sOut = await orgCtx.request.post('/api/gate/sessions', {
        data: { eventId, agendaItemId, qrToken, direction: 'out', gateName: 'Lab B' },
      });
      expect(sOut.ok()).toBeTruthy();
      expect((await sOut.json()).insideCount).toBe(0);

      const certIssueRes = await orgCtx.request.post('/api/certificates/issue', {
        data: { eventId, attendeeId: approveJson.attendee.id, overrideReason: 'Completed Workshop' },
      });
      expect(certIssueRes.ok()).toBeTruthy();
      const serial = (await certIssueRes.json()).certificate.serial_number as string;

      const verifyRes = await pubCtx.request.get(`/api/verify/${encodeURIComponent(serial)}`);
      expect(verifyRes.ok()).toBeTruthy();
      const verifyJson = await verifyRes.json();
      expect(verifyJson.organization).toContain('Acme Summits');
      expect(verifyJson.accreditedHours).toBeGreaterThanOrEqual(0.25);

      // 8. Wave 3 BI Overview & Admin Cron Trigger check
      const biOverview = await (await orgCtx.request.get(`/api/admin/overview?eventId=${eventId}`)).json();
      expect(biOverview.stats.bi.netRevenueCents).toBe(25000);
      expect(biOverview.stats.bi.sponsorFootfall[0]?.leadsCount).toBe(1);
      expect(biOverview.stats.bi.sessionOccupancy[0]?.totalEntered).toBe(1);
      expect((await orgCtx.request.post('/api/cron/reminders')).ok()).toBeTruthy();

      // Verify newly signed up Org Admin can re-authenticate via /login default Email+Password UI
      // AND verify founder can create a 2nd Event via UI, use Forgot Password recovery feedback, and open /admin/report
      const reLoginCtx = await browser.newContext();
      const reLoginPage = await reLoginCtx.newPage();
      await reLoginPage.goto('/login');
      await expect(reLoginPage.locator('input[type="email"]')).toBeVisible();
      await reLoginPage.locator('input[type="email"]').fill(orgEmail);
      await reLoginPage.getByRole('button', { name: /Forgot password|نسيت كلمة المرور/ }).click();
      await reLoginPage.getByRole('button', { name: /Send Recovery Code|إرسال رمز التحقق/ }).click();
      await expect(reLoginPage.locator('body')).toContainText(/Gmail|Resend|رمز التحقق|NO_EMAIL_PROVIDER/i, { timeout: 10_000 });
      await reLoginPage.locator('input[type="password"]').fill(orgPass);
      await reLoginPage.locator('button[type="submit"]').click();
      await reLoginPage.waitForURL('**/admin', { timeout: 15_000 });

      // Founder creates Event #2 from Admin UI modal
      const createEvBtn = reLoginPage.getByRole('button', { name: /Create Event|إنشاء فعالية|\+ فعالية/i }).first();
      await createEvBtn.click();
      await reLoginPage.getByPlaceholder(/New Event Name|اسم الفعالية الجديدة/).fill(`Founder Second Summit ${runId.slice(-4)}`);
      await reLoginPage.locator('form').getByRole('button', { name: /Create Event|إنشاء وتفعيل/ }).click();
      await expect(reLoginPage.locator('aside')).toContainText(`Founder Second Summit ${runId.slice(-4)}`, { timeout: 10_000 });

      // Check /admin/report loads cleanly for founder
      await reLoginPage.goto(`/admin/report?eventId=${encodeURIComponent(eventId)}`);
      await expect(reLoginPage.locator('body')).toContainText('Acme Summits', { timeout: 10_000 });
      await reLoginCtx.close();

      await pubCtx.close();
    } finally {
      await orgCtx.request
        .delete('/api/admin/organization', { data: { confirmSlug: orgSlug } })
        .catch(() => {});
      await orgCtx.close();
    }
  });

  test('Wave 1-2 Studio & Event Bus: Recharts Dashboard, Command Engine Actions, Encrypted Connectors, Rules & Dead-Letter Outbox Worker', async ({
    browser,
  }) => {
    const runId = Date.now().toString();
    const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await adminCtx.newPage();

    let goodConnectorId = '';
    let badConnectorId = '';
    let goodRuleId = '';
    let badRuleId = '';
    let incidentId = '';
    const createdEventIds: string[] = [];
    const secretToken = `TOP_SECRET_HMAC_${runId}`;

    try {
      await page.goto('/login?tab=code');
      await page.locator('input[type="password"]').fill(ADMIN_CODE);
      await page.locator('button[type="submit"]').click();
      await page.waitForURL('**/admin');
      await expect(page.locator('aside')).toBeVisible();

      // 1. Recharts SVG surfaces render in /admin Dashboard
      await expect(page.locator('.recharts-responsive-container').first()).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('svg.recharts-surface').first()).toBeVisible({ timeout: 15_000 });

      // 2. Command Engine Ctrl+K searches quick actions & executes theme/navigation actions cleanly
      await page.keyboard.press('Control+k');
      const cmdInput = page.getByPlaceholder(/Search attendee|ابحث عن مشارك/);
      await expect(cmdInput).toBeVisible();
      await cmdInput.fill('Outbox');
      await expect(page.getByText(/Outbox Queue Worker|تشغيل معالج Outbox/)).toBeVisible();
      await cmdInput.press('Escape');
      await expect(cmdInput).toBeHidden({ timeout: 5_000 });

      // Navigate via Command Engine keyboard Enter to Workflows & Connectors tab
      await page.keyboard.press('Control+k');
      await expect(cmdInput).toBeVisible();
      await cmdInput.fill('n8n');
      await cmdInput.press('Enter');
      await expect(page.getByText(/Encrypted External Connectors Vault|الموصلات الخارجية المشفّرة/)).toBeVisible({
        timeout: 10_000,
      });

      const origin = new URL(page.url()).origin;
      const ov = await (await adminCtx.request.get('/api/admin/overview')).json();
      const eventId = ov.event.id as string;

      // 3. Create encrypted Signed Webhook connector -> verify AES-256 masking & instant latency ping
      const cGoodRes = await adminCtx.request.post('/api/admin/automations', {
        data: {
          kind: 'connector',
          provider: 'webhook',
          name: `E2E Health Sink ${runId.slice(-4)}`,
          config: { url: `${origin}/api/health`, secret: secretToken },
          testNow: true,
        },
      });
      expect(cGoodRes.status()).toBe(201);
      const cGoodJson = await cGoodRes.json();
      goodConnectorId = cGoodJson.connector.id;
      expect(cGoodJson.testResult?.ok).toBe(true);
      expect(cGoodJson.connector?.status).toBe('connected');

      // Ensure raw secret never leaks back in GET API
      const listBefore = await (await adminCtx.request.get('/api/admin/automations')).json();
      expect(JSON.stringify(listBefore)).not.toContain(secretToken);

      // 4. Create If-This-Then-That rule: incident.created (severity=critical) -> health webhook
      const rGoodRes = await adminCtx.request.post('/api/admin/automations', {
        data: {
          kind: 'rule',
          eventId,
          name: `E2E Critical Incident Alert ${runId.slice(-4)}`,
          triggerEvent: 'incident.created',
          conditionJson: { field: 'severity', op: 'eq', value: 'critical' },
          connectorId: goodConnectorId,
          actionConfig: { messageTemplate: '[{{severity}}] {{zone}}: {{description}}' },
        },
      });
      expect(rGoodRes.status()).toBe(201);
      goodRuleId = (await rGoodRes.json()).rule.id;

      // Fire real critical incident via /api/admin/ops -> triggers Event Bus synchronously
      const incRes = await adminCtx.request.post('/api/admin/ops', {
        data: {
          kind: 'incident',
          eventId,
          zone: 'E2E Gate Zone',
          severity: 'critical',
          description: `Power outage drill ${runId.slice(-4)}`,
        },
      });
      expect(incRes.status()).toBe(201);
      incidentId = (await incRes.json()).incident.id;

      const afterCritical = await (await adminCtx.request.get('/api/admin/automations')).json();
      const matchedIncEv = (afterCritical.domainEvents || []).find(
        (e: { event_type: string; payload: { incidentId?: string } }) =>
          e.event_type === 'incident.created' && e.payload?.incidentId === incidentId
      );
      expect(matchedIncEv).toBeTruthy();
      createdEventIds.push(matchedIncEv.id);
      expect(matchedIncEv.status).toBe('processed');
      expect(matchedIncEv.dispatch_results?.[0]?.ok).toBe(true);
      const updatedGoodRule = (afterCritical.rules || []).find((r: { id: string }) => r.id === goodRuleId);
      expect(updatedGoodRule?.run_count).toBeGreaterThanOrEqual(1);

      // 5. Dead-Letter Outbox Worker check: failing endpoint fails -> retries -> hits dead_letter on 5th attempt
      const cBadRes = await adminCtx.request.post('/api/admin/automations', {
        data: {
          kind: 'connector',
          provider: 'webhook',
          name: `E2E Unreachable DLQ ${runId.slice(-4)}`,
          config: { url: 'http://127.0.0.1:1/unreachable-dlq' },
        },
      });
      expect(cBadRes.status()).toBe(201);
      badConnectorId = (await cBadRes.json()).connector.id;

      const rBadRes = await adminCtx.request.post('/api/admin/automations', {
        data: {
          kind: 'rule',
          eventId,
          name: `E2E DLQ Failure Rule ${runId.slice(-4)}`,
          triggerEvent: 'automation.test',
          conditionJson: { field: 'dlqTag', op: 'eq', value: runId },
          connectorId: badConnectorId,
        },
      });
      expect(rBadRes.status()).toBe(201);
      badRuleId = (await rBadRes.json()).rule.id;

      const simRes = await adminCtx.request.post('/api/admin/automations', {
        data: {
          kind: 'simulate_event',
          eventId,
          eventType: 'automation.test',
          payload: { dlqTag: runId, description: 'DLQ retry lifecycle test' },
          processNow: true,
        },
      });
      expect(simRes.status()).toBe(201);
      const badEvId = (await simRes.json()).domainEventId as string;
      expect(badEvId).toBeTruthy();
      createdEventIds.push(badEvId);

      // 1st attempt ran on simulate_event -> failed. Replay 4 more times via Outbox Worker -> dead_letter!
      for (let i = 0; i < 4; i++) {
        const wk = await adminCtx.request.post('/api/workers/outbox', {
          data: { domainEventId: badEvId, includeDeadLetter: false, forceNow: true },
        });
        expect(wk.ok()).toBeTruthy();
      }

      const afterDlq = await (await adminCtx.request.get('/api/admin/automations')).json();
      const dlqEv = (afterDlq.domainEvents || []).find((e: { id: string }) => e.id === badEvId);
      expect(dlqEv?.status).toBe('dead_letter');
      expect(dlqEv?.attempts).toBeGreaterThanOrEqual(5);
      expect(dlqEv?.last_error).toBeTruthy();

      // Reload tab and assert UI inspector shows Dead-Letter count cleanly
      await page.reload();
      await page.locator('aside').getByRole('button', { name: /Connectors & Workflows|الموصلات والأتمتة/ }).click();
      await expect(page.getByText(/Outbox & Dead-Letter Inspector|مراقب طابور الأحداث/)).toBeVisible({
        timeout: 15_000,
      });
    } finally {
      if (goodRuleId) {
        await adminCtx.request.delete(`/api/admin/automations?kind=rule&id=${goodRuleId}`).catch(() => {});
      }
      if (badRuleId) {
        await adminCtx.request.delete(`/api/admin/automations?kind=rule&id=${badRuleId}`).catch(() => {});
      }
      if (goodConnectorId) {
        await adminCtx.request.delete(`/api/admin/automations?kind=connector&id=${goodConnectorId}`).catch(() => {});
      }
      if (badConnectorId) {
        await adminCtx.request.delete(`/api/admin/automations?kind=connector&id=${badConnectorId}`).catch(() => {});
      }
      if (incidentId) {
        await adminCtx.request.delete(`/api/admin/ops?kind=incident&id=${incidentId}`).catch(() => {});
      }
      for (const evId of createdEventIds) {
        await adminCtx.request.delete(`/api/admin/automations?kind=event&id=${evId}`).catch(() => {});
      }
      await adminCtx.close();
    }
  });
});
