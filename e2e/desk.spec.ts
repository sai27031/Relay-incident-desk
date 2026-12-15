import { expect, test, type Page } from '@playwright/test';

async function dashboard(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
}

test('review the desktop and mobile dashboard', async ({ page }) => {
  await dashboard(page);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'test-results/overview.png', fullPage: true });
  await page.getByRole('button', { name: /Elevated API response times/ }).click();
  await expect(page.getByRole('heading', { name: 'Timeline' })).toBeVisible();
  await page.screenshot({ path: 'test-results/timeline.png' });
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/phone.png', fullPage: true });
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
});

test('report, resolve, refresh and find an incident', async ({ page }) => {
  await dashboard(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'New incident' }).click();
  await page.getByLabel('Incident title').fill('Mobile sign-in timeout');
  await page.getByRole('combobox', { name: 'Affected service' }).selectOption('Auth Service');
  await page.getByLabel('Impact summary').fill('Mobile users cannot start new sessions.');
  await page.getByRole('button', { name: 'Create incident' }).click();
  await page.getByRole('combobox', { name: 'Status' }).selectOption('Resolved');
  await page.getByLabel('Update note').fill('Rolled back and verified login.');
  await page.getByRole('button', { name: 'Post update' }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Auth Service Operational' })).toBeVisible();
  await page.getByRole('button', { name: 'Search incidents' }).click();
  await page.getByRole('textbox', { name: 'Search incidents' }).fill('mobile sign-in');
  await page.getByRole('button', { name: /Mobile sign-in timeout/ }).click();
  await expect(page.getByText('Rolled back and verified login.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Post update' })).toHaveCount(0);
});
test('register a service and inspect its empty queue', async ({ page }) => {
  await dashboard(page);
  await page.getByRole('button', { name: 'Services', exact: true }).click();
  await page.getByRole('button', { name: 'Add service' }).click();
  await page.getByLabel('Service name').fill('Event Stream');
  await page.getByRole('dialog').getByRole('button', { name: 'Add service' }).click();
  await page.getByRole('button', { name: /Event Stream/ }).click();
  await expect(page.getByText('No incidents to show.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Service filter' }).selectOption('Payment Service');
  await expect(page.getByRole('button', { name: /Payment processing failures/ })).toBeVisible();
});
test('a shared status board shows health only and honors revocation', async ({ page, browser }) => {
  await dashboard(page);
  await page.getByRole('button', { name: 'Status page' }).click();
  await page.getByRole('button', { name: 'Create link' }).click();
  const url = await page.getByLabel('Status page URL').inputValue();
  const visitor = await browser.newPage();
  await visitor.goto(url);
  await expect(visitor.getByText('Payment Service')).toBeVisible();
  await expect(visitor.getByText('Sai Sujan')).toHaveCount(0);
  await page.getByRole('button', { name: 'Revoke link' }).click();
  await expect(page.getByText('Private preview')).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByRole('alert')).toContainText('unavailable');
  await visitor.close();
});

test('two tabs can reconcile a conflict without losing a draft', async ({ page, context }) => {
  await dashboard(page);
  const other = await context.newPage();
  await dashboard(other);
  for (const tab of [page, other]) {
    await tab.getByRole('button', { name: /Payment processing failures/ }).click();
  }
  const draft = 'Observed the same spike on both gateways.';
  await other.getByLabel('Update note').fill(draft);
  await page.getByLabel('Update note').fill('Checking the latest gateway deployment.');
  await page.getByRole('button', { name: 'Post update' }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await other.getByRole('button', { name: 'Post update' }).click();
  await other.getByRole('button', { name: 'Use latest details' }).click();
  await expect(other.getByLabel('Update note')).toHaveValue(draft);
  await other.getByRole('button', { name: 'Post update' }).click();
  await expect(other.getByRole('article')).toHaveCount(3);
});
