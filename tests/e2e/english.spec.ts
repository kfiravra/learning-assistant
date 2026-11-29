import { expect, test } from '@playwright/test';
import { knownMessage } from './fake-llm';

test('an answer that the LLM judges, then a hint', async ({ page }) => {
  await page.goto('/exercise/animal-1');
  const feedLines = page.getByRole('log').getByRole('paragraph');

  await page.getByLabel('התשובה שלכם').fill('I like dogs.');
  await page.getByRole('button', { name: 'בדיקה' }).click();
  // The fake LLM judges the first criterion met and the others not.
  const afterAnswer = ['I like dogs.', 'בדרך הנכונה', knownMessage];
  await expect(feedLines).toHaveText(afterAnswer);

  await page.getByRole('button', { name: 'רמז' }).click();
  await expect(feedLines).toHaveText([...afterAnswer, 'ביקשתי רמז', 'רמז 1 מתוך 3', knownMessage]);
});
