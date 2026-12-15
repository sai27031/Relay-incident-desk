// Run against a local production build. Only this isolated browser context gets captions.
import { chromium } from 'playwright';
import { setTimeout as hold } from 'node:timers/promises';
import { rename } from 'node:fs/promises';

const browser = await chromium.launch();
const size = { width: 1376, height: 1000 };
const context = await browser.newContext({
  viewport: size,
  timezoneId: 'UTC',
  recordVideo: { dir: 'test-results', size },
});
const page = await context.newPage();
const button = (name) => page.getByRole('button', { name });
const option = (name) => page.getByRole('combobox', { name, exact: true });
async function caption(text) {
  await page.evaluate((text) => {
    const host = document.querySelector('dialog[open]') || document.body;
    let title = document.getElementById('walkthrough');
    if (!title) {
      title = document.createElement('div');
      title.id = 'walkthrough';
      title.style.cssText =
        'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:99;border-radius:12px;background:#201b38;color:white;box-shadow:0 4px 25px #17182b35;font:550 20px/1.4 "Inter Variable";padding:14px 24px;white-space:nowrap;pointer-events:none;border-left:5px solid #9479ff';
    }
    host.append(title);
    title.textContent = text;
  }, text);
}
async function choose(locator) {
  await locator.hover();
  await hold(420);
  await locator.click();
}
try {
  await page.goto('http://127.0.0.1:4321/');
  await button(/Payment Service Outage/).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await caption('A critical payment failure has put checkout in outage.');
  await hold(2800);
  await choose(button(/Payment processing failures/));
  await caption('The timeline shows who owns the incident and what customers see.');
  await hold(2900);
  await option('Status').selectOption('Identified');
  await page
    .getByLabel('Update note')
    .pressSequentially('The latest gateway release is timing out. Starting rollback.', {
      delay: 38,
    });
  await choose(button('Post update'));
  await page.getByRole('article').nth(1).waitFor();
  await caption('Each update stays in the incident history.');
  await hold(2400);
  await option('Status').selectOption('Resolved');
  await page
    .getByLabel('Update note')
    .pressSequentially('Rollback complete. Verified successful card payments and normal latency.', {
      delay: 36,
    });
  await choose(button('Post update'));
  await page.getByRole('article').nth(2).waitFor();
  await caption('Recovery confirmed. The timeline is now read-only.');
  await hold(3000);
  await choose(button('Close'));
  await button(/Payment Service Operational/).waitFor();
  await caption('Payment Service is operational again. Two incidents remain.');
  await hold(3000);
  await choose(button('Status page'));
  await caption('Share service health without exposing internal notes or names.');
  await hold(1700);
  await choose(button('Create link'));
  const link = await page.getByLabel('Status page URL').inputValue();
  await hold(1150);
  await page.goto(link);
  await page.getByText('Payment Service').waitFor();
  await caption('This is the read-only view. The on-call engineer can revoke access.');
  await hold(3500);
  await page.goBack();
  await button('Revoke link').click();
  await page.getByText('Private preview').waitFor();
  await caption('Link revoked. The status page is private again.');
  await hold(2500);
  const video = page.video();
  await context.close();
  await rename(await video.path(), 'test-results/relay-demo.webm');
} finally {
  await browser.close();
}
