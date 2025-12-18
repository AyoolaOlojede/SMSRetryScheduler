import { test, expect } from '@playwright/test';

test.describe('Messages', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/messages');
  });

  test('should display message management page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Message Management' })).toBeVisible();
  });

  test('should have send message form', async ({ page }) => {
    await expect(page.locator('textarea[id="content"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /Send Message/i })).toBeVisible();
  });

  test('should allow sending a message', async ({ page }) => {
    const textarea = page.locator('textarea[id="content"]');
    await textarea.fill('Test message from E2E');
    
    const submitButton = page.getByRole('button', { name: /Send Message/i });
    await submitButton.click();
    
    // Wait for message to be sent (you might need to adjust this based on your API)
    await page.waitForTimeout(1000);
  });

  test('should have export buttons', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export JSON' })).toBeVisible();
  });

  test('should have filters', async ({ page }) => {
    await expect(page.getByText('Status Filters')).toBeVisible();
    await expect(page.locator('input[placeholder="Search by ID or content..."]')).toBeVisible();
  });
});



