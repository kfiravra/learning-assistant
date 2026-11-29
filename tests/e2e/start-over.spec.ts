import { expect, test } from '@playwright/test';
import { knownMessage } from './fake-llm';

test('starting over clears the feed, and the next hint is at level 1 again', async ({ page }) => {
  await page.goto('/exercise/equation-1');
  const helpButton = page.getByRole('button', { name: 'רמז' });
  const feedLines = page.getByRole('log').getByRole('paragraph');

  await page.getByLabel('התשובה שלכם').fill('3x = 14');
  await page.getByRole('button', { name: 'בדיקה' }).click();
  await helpButton.click();
  await expect(feedLines).toHaveText([
    '3x = 14',
    'עוד לא',
    knownMessage,
    'ביקשתי רמז',
    'רמז 1 מתוך 3',
    knownMessage,
  ]);

  await page.getByRole('button', { name: 'התחלה מחדש' }).click();
  await expect(feedLines).toHaveCount(0);

  // In the session that was left, this click would have been the second hint.
  await helpButton.click();
  await expect(feedLines).toHaveText(['ביקשתי רמז', 'רמז 1 מתוך 3', knownMessage]);
});
