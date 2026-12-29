import { test, expect } from './fixtures';

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;

test.describe('Admin Access Control & Store Management', () => {
  test('Non-admin visitor is denied access to /admin', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.locator('.admin-denied-container')).toBeVisible();
    await expect(page.getByText('Restricted Area')).toBeVisible();
  });

  test('Admin user can view Orders, Inquiries, Sale Controls, and Coupon Manager', async ({ page }) => {
    test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD in .env.local');

    await page.goto('/account');
    const loginForm = page.locator('form').filter({ has: page.locator('input[type="password"]') });
    await loginForm.locator('input[type="email"]').fill(ADMIN_EMAIL!);
    await loginForm.locator('input[type="password"]').fill(ADMIN_PASSWORD!);
    await loginForm.getByRole('button', { name: /SIGN IN/i }).click();
    await expect(loginForm).toBeHidden({ timeout: 15_000 });

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Admin Dashboard' })).toBeVisible();

    // Default tab: Orders
    const ordersTab = page.getByRole('button', { name: /Orders/i });
    await expect(ordersTab).toHaveClass(/active/);

    // Inquiries tab
    await page.getByRole('button', { name: /Inquiries/i }).click();
    await expect(page.getByRole('heading', { name: /Messages & Support Replies/i })).toBeVisible();

    // Promotions & Coupons tab (Storewide Promotion + Coupon Creator)
    await page.getByRole('button', { name: /Promotions & Coupons/i }).click();

    const saleCard = page.locator('.sale-control-card');
    await expect(saleCard).toBeVisible();
    await expect(saleCard.locator('input[type="number"]')).toBeVisible();

    const couponCard = page.locator('.coupon-manager-card');
    await expect(couponCard).toBeVisible();
    await expect(couponCard.locator('input[placeholder="WELCOME15"]')).toBeVisible();
  });
});