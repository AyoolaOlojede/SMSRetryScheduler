import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display dashboard title', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('should show system status', async ({ page }) => {
    await expect(page.getByText('System Status')).toBeVisible();
  });

  test('should have start and stop buttons', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  });

  test('should display metrics cards', async ({ page }) => {
    await expect(page.getByText('Total Processed')).toBeVisible();
    await expect(page.getByText('Currently Processing')).toBeVisible();
  });

  test('should toggle system status', async ({ page }) => {
    const stopButton = page.getByRole('button', { name: 'Stop' });
    if (await stopButton.isEnabled()) {
      await stopButton.click();
      await expect(page.getByText('Stopped')).toBeVisible();
    }
  });
});



