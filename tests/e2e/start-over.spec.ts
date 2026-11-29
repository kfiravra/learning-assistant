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

test('another exercise reached through the browser history starts with a feed of its own', async ({
  page,
}) => {
  // Inside the application all the way: the router keeps the exercise screen when only the id
  // of the address changes, so the screen itself must start again.
  await page.goto('/');
  await page.getByRole('link', { name: 'חיבור', exact: true }).click();
  await expect(page.getByText('חשבו: 47 + 38')).toBeVisible();
  await page.getByRole('link', { name: 'עוזר למידה' }).click();
  await page.getByRole('link', { name: 'חיסור', exact: true }).click();
  const answerInput = page.getByLabel('התשובה שלכם');
  const feedLines = page.getByRole('log').getByRole('paragraph');
  await answerInput.fill('35');
  await page.getByRole('button', { name: 'בדיקה' }).click();
  await expect(feedLines).toHaveText(['35', 'נכון', 'נכון! פתרתם את התרגיל.']);
  await expect(answerInput).toBeDisabled();

  // Two steps back in one jump: from the solved subtraction straight to the addition.
  await page.evaluate(() => window.history.go(-2));

  await expect(page).toHaveURL(/\/exercise\/addition-1$/);
  await expect(page.getByText('חשבו: 47 + 38')).toBeVisible();
  await expect(feedLines).toHaveCount(0);
  await expect(answerInput).toBeEnabled();
  await expect(answerInput).toHaveValue('');
});
