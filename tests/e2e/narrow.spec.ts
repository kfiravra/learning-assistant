import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { knownMessage } from './fake-llm';

const narrowViewport = { width: 390, height: 844 };

test.use({ viewport: narrowViewport });

/** The input and both buttons are whole inside the viewport, and nothing makes the page wider than it. */
async function expectTheAnswerAreaToFit(page: Page): Promise<void> {
  await expect(page.getByLabel('התשובה שלכם')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'בדיקה' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: 'רמז' })).toBeInViewport({ ratio: 1 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(narrowViewport.width);
}

test('at 390 wide the exercise screen fits, also with an answer and a hint in the feed', async ({
  page,
}) => {
  await page.goto('/exercise/equation-1');
  await expect(page.getByText('פתרו את המשוואה: 3x + 4 = 19')).toBeVisible();
  await expectTheAnswerAreaToFit(page);

  await page.getByLabel('התשובה שלכם').fill('3x = 14');
  await page.getByRole('button', { name: 'בדיקה' }).click();
  await page.getByRole('button', { name: 'רמז' }).click();
  await expect(page.getByRole('log').getByRole('paragraph')).toHaveText([
    '3x = 14',
    'עוד לא',
    knownMessage,
    'ביקשתי רמז',
    'רמז 1 מתוך 3',
    knownMessage,
  ]);
  await expectTheAnswerAreaToFit(page);
});
