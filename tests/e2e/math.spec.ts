import { expect, test } from '@playwright/test';
import { knownMessage } from './fake-llm';

// The solution of `equation-1` as a number on its own: 5, and not 15 or 5.5 (ARCHITECTURE.md
// section 10). Written here by hand and not taken from the validator.
const solutionOnItsOwn = /(?<![\d.])5(?!\d|\.\d)/;

test('a wrong answer, a hint, a correct step and the answer, with no solution in the feed before the end', async ({
  page,
}) => {
  await page.goto('/exercise/equation-1');
  const answerInput = page.getByLabel('התשובה שלכם');
  const checkButton = page.getByRole('button', { name: 'בדיקה' });
  const helpButton = page.getByRole('button', { name: 'רמז' });
  // Every line of the feed, in order: an answer or a help request, then the label and the message.
  const feedLines = page.getByRole('log').getByRole('paragraph');

  await answerInput.fill('3x = 14');
  await checkButton.click();
  const afterWrongAnswer = ['3x = 14', 'עוד לא', knownMessage];
  await expect(feedLines).toHaveText(afterWrongAnswer);

  await helpButton.click();
  const afterHint = [...afterWrongAnswer, 'ביקשתי רמז', 'רמז 1 מתוך 3', knownMessage];
  await expect(feedLines).toHaveText(afterHint);

  await answerInput.fill('3x = 15');
  await checkButton.click();
  const afterCorrectStep = [...afterHint, '3x = 15', 'בדרך הנכונה', 'צעד נכון. המשיכו.'];
  await expect(feedLines).toHaveText(afterCorrectStep);

  await expect(feedLines.filter({ hasText: solutionOnItsOwn })).toHaveCount(0);

  await answerInput.fill('5');
  await checkButton.click();
  await expect(feedLines).toHaveText([...afterCorrectStep, '5', 'נכון', 'נכון! פתרתם את התרגיל.']);
  // The same filter finds the solution once the student wrote it, so the check above could fail.
  await expect(feedLines.filter({ hasText: solutionOnItsOwn })).toHaveText(['5']);
  await expect(answerInput).toBeDisabled();
  await expect(checkButton).toBeDisabled();
  await expect(helpButton).toBeDisabled();
  await expect(page.getByRole('link', { name: 'חזרה לרשימת התרגילים' })).toBeVisible();
});
