import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { translate, type MessageKey } from '../../client/i18n';
import type { Language } from '../../shared/languages';
import { E2E_ADMIN_TOKEN } from '../../playwright.config';
import { installFakeSpeech } from './fakeSpeech';

/**
 * Phone-first TikTok live (`/?mode=mobile-live`) against the built server with the simulated
 * chat, on Pixel 7 and iPhone 14 (D-125): unlock, connect a live, play on one portrait page,
 * hide the controls, viewers answer in the chat, axe.
 */

function t(language: Language) {
  return (key: MessageKey, params: Record<string, string | number> = {}) =>
    translate(key, params, language);
}

async function seriousAxe(page: Page): Promise<void> {
  const scan = await new AxeBuilder({ page }).analyze();
  expect(
    scan.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? '')),
  ).toEqual([]);
}

async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function unlock(page: Page, language: Language): Promise<void> {
  const tr = t(language);
  await page.goto(`/?mode=mobile-live&lang=${language}`);
  await expect(page.getByRole('heading', { name: tr('mobileLive.title') })).toBeVisible();
  await page.getByLabel(tr('admin.token')).fill(E2E_ADMIN_TOKEN);
  await page.getByRole('button', { name: tr('admin.unlock') }).click();
  const close = page.getByRole('button', { name: tr('admin.closeRoom') });
  if (await close.isVisible()) await close.click();
  await expect(page.getByRole('button', { name: tr('mobileLive.connect') })).toBeVisible();
  await expect(page.getByText(tr('admin.simulated'))).toBeVisible();
}

test('phone live: connect, hide controls, start, chat answers and axe', async ({ page }) => {
  test.setTimeout(120_000);
  const tr = t('fr');
  await installFakeSpeech(page.context());
  await unlock(page, 'fr');

  await page.getByLabel(tr('admin.live')).fill('@Phone_Live');
  await page.getByRole('button', { name: tr('mobileLive.connect') }).click();
  await expect(page.getByText(tr('overlay.join'))).toBeVisible();
  await expect(page.getByTestId('mobile-live-controls')).toBeVisible();
  await seriousAxe(page);
  await noHorizontalScroll(page);

  await page.getByTestId('mobile-live-hide-controls').click();
  await expect(page.getByTestId('mobile-live-controls')).toHaveCount(0);
  await expect(page.getByText(tr('overlay.join'))).toBeVisible();
  await page.getByTestId('mobile-live-show-controls').click();
  await expect(page.getByTestId('mobile-live-controls')).toBeVisible();

  await page.getByRole('button', { name: tr('control.start') }).click();
  await expect(page.getByRole('timer')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('mobile-live-stage').getByText('A', { exact: true })).toBeVisible();
  await seriousAxe(page);

  const viewers = ['camille_live', 'yanis_tv', 'lea_quiz'];
  for (const [index, viewer] of viewers.entries()) {
    await page.request.post('/api/admin/tiktok/chat', {
      headers: { Authorization: `Bearer ${E2E_ADMIN_TOKEN}` },
      data: { uniqueId: viewer, comment: 'ABC'[index] },
    });
  }
  await expect(
    page.getByTestId('mobile-live-last-answers').getByText('camille_live'),
  ).toBeVisible();
  await expect(page.getByText('yanis_tv').first()).toBeVisible();
  await expect(
    page.getByTestId('mobile-live-last-answers').getByText(tr('mobileLive.locked')),
  ).toHaveCount(3);

  const voice = page.getByTestId('voice-toggle');
  await expect(voice).toBeVisible();
  const on = tr('mobileLive.voiceOn');
  const off = tr('mobileLive.voiceOff');
  if (await voice.filter({ hasText: on }).isVisible()) {
    await voice.click();
    await expect(voice).toHaveText(off);
    await voice.click();
    await expect(voice).toHaveText(on);
  }

  await page.getByRole('button', { name: tr('control.skip'), exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: tr('common.confirm') })
    .click();
  await expect(
    page.getByTestId('mobile-live-last-answers').getByText('A', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('camille_live').first()).toBeVisible();

  await page.getByRole('button', { name: tr('control.close') }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: tr('common.confirm') })
    .click();
  await expect(page.getByRole('button', { name: tr('mobileLive.connect') })).toBeVisible({
    timeout: 15_000,
  });
});

test('phone live in Arabic is right-to-left and playable', async ({ page }) => {
  test.setTimeout(90_000);
  const tr = t('ar');
  await installFakeSpeech(page.context());
  await unlock(page, 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: tr('mobileLive.connect') }).click();
  await expect(page.getByText(tr('overlay.join'))).toBeVisible();
  await seriousAxe(page);
  await noHorizontalScroll(page);
  await page.getByRole('button', { name: tr('control.start') }).click();
  await expect(page.getByRole('timer')).toBeVisible({ timeout: 10_000 });
  await seriousAxe(page);
  await page.getByRole('button', { name: tr('control.close') }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: tr('common.confirm') })
    .click();
  await expect(page.getByRole('button', { name: tr('mobileLive.connect') })).toBeVisible({
    timeout: 15_000,
  });
});
