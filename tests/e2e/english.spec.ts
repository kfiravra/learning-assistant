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

test('an answer with a blocked word is refused with its own label, and the next answer goes on as usual', async ({
  page,
}) => {
  await page.goto('/exercise/animal-1');
  const answerInput = page.getByLabel('התשובה שלכם');
  const checkButton = page.getByRole('button', { name: 'בדיקה' });
  const feedLines = page.getByRole('log').getByRole('paragraph');

  // The blocked-words list is code, so the fake LLM has no part in the refusal.
  await answerInput.fill('my dog is an idiot');
  await checkButton.click();
  const afterRefusal = [
    'my dog is an idiot',
    'לא מתאים',
    'בואו נשמור על שפה מכבדת. כתבו את התשובה שלכם לתרגיל.',
  ];
  await expect(feedLines).toHaveText(afterRefusal);
  await expect(answerInput).toBeEnabled();

  await answerInput.fill('I like dogs.');
  await checkButton.click();
  await expect(feedLines).toHaveText([
    ...afterRefusal,
    'I like dogs.',
    'בדרך הנכונה',
    knownMessage,
  ]);
});
