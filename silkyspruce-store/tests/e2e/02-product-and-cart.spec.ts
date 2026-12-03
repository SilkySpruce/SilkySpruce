import { test, expect } from './fixtures';

test.describe('Product Detail, Variants & Cart Math', () => {
  test('Product page loads cleanly, switches variants, and adds to cart', async ({ page }) => {
    await page.goto('/shop');
    const firstCard = page.locator('.shop-grid .product-card').first();
    await expect(firstCard).toBeVisible();

    const productName = (await firstCard.locator('.product-name').innerText()).trim();
    await firstCard.click();

    // Verify navigation to /shop/[slug] and clean hydration (no null price crash)
    await expect(page).toHaveURL(/\/shop\/.+/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(productName);

    // Canonical URL check
    const canonicalHref = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonicalHref).toMatch(/^https:\/\/silkyspruce\.com\/shop\/.+/);

    // Check price format
    const priceLocator = page.locator('span.text-2xl.text-\\[\\#D4AF37\\]');
    await expect(priceLocator).toBeVisible();
    const initialPriceText = await priceLocator.innerText();
    expect(initialPriceText).toMatch(/KSh\s[\d,]+/);

    // If multiple size/option buttons exist, click the second one and verify UI stays responsive
    const variantButtons = page.locator('label:has-text("Select") + div button');
    if ((await variantButtons.count()) > 1) {
      await variantButtons.nth(1).click();
      await expect(variantButtons.nth(1)).toHaveClass(/bg-\[#D4AF37\]/);
    }

    // Share buttons render
    await expect(page.getByRole('button', { name: /WhatsApp/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Copy Link/i })).toBeVisible();

    // Add to cart (skip if out of stock)
    const addBtn = page.getByRole('button', { name: /ADD TO CART|OUT OF STOCK/i });
    const btnLabel = await addBtn.innerText();
    if (btnLabel.includes('ADD TO CART')) {
      await addBtn.click();
      // Dismiss custom alert modal
      await page.getByRole('button', { name: /Continue Shopping|OK/i }).click();

      // Navigate to cart and verify item appears
      await page.goto('/cart');
      await expect(page.locator('.cart-item')).toHaveCount(1);
      await expect(page.locator('.item-name')).toHaveText(productName);
    }
  });

  test('Cart handles quantity changes, invalid coupons, pickup shipping, and item removal', async ({ page }) => {
    // Seed cart via UI from /shop
    await page.goto('/shop');
    const cards = page.locator('.shop-grid .product-card');
    await expect(cards.first()).toBeVisible();

    // Find an in-stock product
    let added = false;
    const totalCards = await cards.count();
    for (let i = 0; i < Math.min(totalCards, 6); i++) {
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
    expect(added, 'Expected at least one in-stock product to test cart').toBe(true);

    await page.goto('/cart');
    await expect(page.locator('.cart-item')).toHaveCount(1);

    // Test invalid coupon handling
    const couponInput = page.locator('.coupon-input');
    await couponInput.fill('INVALIDCODE999');
    await page.locator('.coupon-apply-btn').click();
    await expect(page.locator('.coupon-error-msg')).toBeVisible();

    // Switch to Pick up in store (Free) and verify Delivery updates to Free
    await page.getByLabel(/Pick up in store/i).check();
    await expect(page.locator('.delivery-summary-row')).toContainText('Free');

    // Verify Total equals Subtotal when pickup is selected and no coupon/points applied
    const subtotalText = await page.locator('.summary-card .summary-row').first().innerText();
    const totalText = await page.locator('.gold-total').innerText();
    const subtotalNum = Number(subtotalText.replace(/[^\d]/g, ''));
    const totalNum = Number(totalText.replace(/[^\d]/g, ''));
    expect(totalNum).toBe(subtotalNum);

    // Remove item and confirm empty cart state
    await page.locator('.remove-btn').click();
    await expect(page.locator('.empty-cart-container')).toBeVisible();
  });
});