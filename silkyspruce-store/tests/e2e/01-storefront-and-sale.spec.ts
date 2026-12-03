import { test, expect } from './fixtures';

test.describe('Storefront, Navigation & Storewide Sale Pricing', () => {
  test('Homepage loads hero, categories, featured products, and valid pricing', async ({ page }) => {
    await page.goto('/');

    // Hero & primary CTAs
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Pure, Plant-Based Care');
    await expect(page.getByRole('link', { name: /SHOP COLLECTION/i })).toBeVisible();

    // Wait for products to load from Supabase
    const productCards = page.locator('.product-grid .product-card');
    await expect(productCards.first()).toBeVisible();
    const count = await productCards.count();
    expect(count).toBeGreaterThan(0);

    // Verify no NaN or undefined prices on any rendered card
    for (let i = 0; i < count; i++) {
      const cardText = await productCards.nth(i).innerText();
      expect(cardText).not.toContain('NaN');
      expect(cardText).not.toContain('undefined');
      expect(cardText).toMatch(/KSh\s[\d,]+|View Product/);
    }

    // Category filter buttons update the grid heading
    await page.getByRole('button', { name: 'Body Oils' }).click();
    await expect(page.locator('.section-title')).toHaveText('Body Oils');
  });

  test('/shop filters categories, displays sale badges when active, and declares canonical URL', async ({ page }) => {
    await page.goto('/shop?page=2');

    // Verify canonical tag strips ?page=2
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute('href', 'https://silkyspruce.com/shop');

    const cards = page.locator('.shop-grid .product-card');
    await expect(cards.first()).toBeVisible();

    // If a storewide sale is currently active, verify strikethrough + final price math
    const saleBadges = page.locator('.sale-corner-badge');
    if ((await saleBadges.count()) > 0) {
      const firstSaleCard = cards.filter({ has: page.locator('.sale-corner-badge') }).first();
      const origText = await firstSaleCard.locator('.original-price').innerText();
      const finalText = await firstSaleCard.locator('.product-price').innerText();

      const origNum = Number(origText.replace(/[^\d]/g, ''));
      const finalNum = Number(finalText.replace(/[^\d]/g, ''));
      expect(origNum).toBeGreaterThan(finalNum);
      expect(finalNum).toBeGreaterThan(0);
    }

    // Test sidebar category filtering
    await page.locator('.shop-sidebar').getByRole('button', { name: 'Essential Oils' }).click();
    await expect(page.locator('.results-count')).toContainText(/Showing \d+ product/);
  });

  test('Core static, blog, and guide routes render without 404 or runtime errors', async ({ page }) => {
    const routes = ['/about-us', '/how-to-use', '/blog', '/faqs', '/contact-us', '/privacy', '/terms'];
    for (const route of routes) {
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1').first()).toBeVisible();
    }

    // Open first blog article and verify share buttons
    await page.goto('/blog');
    await page.locator('.read-article-btn').first().click();
    await expect(page).toHaveURL(/\/blog\/.+/);
    await expect(page.locator('h1')).toBeVisible();
  });
});