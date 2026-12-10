import { test, expect } from '@playwright/test';

test.describe('GateOS Enterprise Cloud E2E', () => {
  test('home, claim, gate, and verify portals load cleanly', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await page.goto('/claim');
    await expect(page.locator('form')).toBeVisible();
    await page.goto('/verify');
    await expect(page.locator('form')).toBeVisible();
    await page.goto('/gate');
    await expect(page.locator('form')).toBeVisible();
  });

  test('health endpoint returns JSON status', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json).toHaveProperty('timestamp');
  });
});
