import { test, expect } from './fixtures';

const BUYER_EMAIL = process.env.E2E_BUYER_EMAIL;
const BUYER_PASSWORD = process.env.E2E_BUYER_PASSWORD;

test.describe('Authentication, Referrals, Loyalty & Sandbox Checkout', () => {
  test('ReferralTracker persists ?ref= code in localStorage across navigation', async ({ page }) => {
    await page.goto('/?ref=SILKY-TEST99');

    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('silky_referral_code')))
      .toBe('SILKY-TEST99');

    const storedExpiry = await page.evaluate(() => localStorage.getItem('silky_referral_expiry'));
    expect(Number(storedExpiry)).toBeGreaterThan(Date.now());

    await page.goto('/shop');
    const persistedCode = await page.evaluate(() => localStorage.getItem('silky_referral_code'));
    expect(persistedCode).toBe('SILKY-TEST99');
  });

  test('Guest attempting checkout is prompted to sign in', async ({ page }) => {
    await page.goto('/shop');
    const cards = page.locator('.shop-grid .product-card');
    await expect(cards.first()).toBeVisible();

    for (let i = 0; i < Math.min(await cards.count(), 6); i++) {
      await page.goto('/shop');
      await cards.nth(i).click();
      const addBtn = page.getByRole('button', { name: /ADD TO CART|OUT OF STOCK/i });
      if ((await addBtn.innerText()).includes('ADD TO CART')) {
        await addBtn.click();
        await page.getByRole('button', { name: /Continue Shopping|OK/i }).click();
        break;
      }
    }

    await page.goto('/cart');
    await page.getByRole('button', { name: /SIGN IN TO CHECKOUT/i }).click();
    await expect(page).toHaveURL(/\/account/);
  });

  test('Authenticated buyer views referral link and completes sandbox pickup order', async ({ page }) => {
    test.skip(!BUYER_EMAIL || !BUYER_PASSWORD, 'Set E2E_BUYER_EMAIL and E2E_BUYER_PASSWORD in .env.local');

    // 1. Sign in
    await page.goto('/account');
    const loginForm = page.locator('form').filter({ has: page.locator('input[type="password"]') });
    await loginForm.locator('input[type="email"]').fill(BUYER_EMAIL!);
    await loginForm.locator('input[type="password"]').fill(BUYER_PASSWORD!);
    await loginForm.getByRole('button', { name: /SIGN IN/i }).click();
    await expect(loginForm).toBeHidden({ timeout: 15_000 });

    // 2. Verify Loyalty & Referrals tab renders referral URL
    await page.goto('/account?tab=loyalty');
    await expect(page.locator('.loyalty-card')).toBeVisible();
    await expect(page.locator('input[readonly][value*="?ref=SILKY-"]')).toBeVisible();

    // 3. Add an in-stock item to cart
    await page.goto('/shop');
    const cards = page.locator('.shop-grid .product-card');
    await expect(cards.first()).toBeVisible();
    let added = false;
    const totalCards = await cards.count();
    for (let i = 0; i < totalCards; i++) {
      await page.goto('/shop');
      await cards.nth(i).click();
      const addBtn = page.getByRole('button', { name: /ADD TO CART|OUT OF STOCK/i });
      if ((await addBtn.innerText()).includes('ADD TO CART')) {
        await addBtn.click();
        await page.getByRole('button', { name: /Continue Shopping|OK/i }).click();
        added = true;
        break;
      }
    }
    expect(added, 'Need at least one in-stock product in Supabase for checkout test').toBe(true);

    // 4. Complete Sandbox Checkout with Store Pickup
    await page.goto('/cart');
    await expect(page.locator('.cart-item')).toHaveCount(1);
    await page.locator('label, .delivery-option, div').filter({ hasText: /^Pick up in store/i }).first().click();

    // Auto-accept browser window.confirm for sandbox simulation
    page.once('dialog', (dialog) => dialog.accept());

    const checkoutBtn = page.locator('.checkout-btn');
    await checkoutBtn.click();

    // Confirm order placement alert and redirect to Order History
    await expect(page.getByText(/Order ORD-\d+ placed!/i)).toBeVisible({ timeout: 25_000 });
    await page.getByRole('button', { name: /OK/i }).click();
    await expect(page).toHaveURL(/\/account\?tab=orders/);
    await expect(page.locator('.order-card').first()).toBeVisible();
  });
});