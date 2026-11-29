import { expect, test } from '@playwright/test';
import type { PublicExercise } from '../../shared/api';

type ExerciseOfTheList = Pick<PublicExercise, 'subjectName' | 'title'>;

/** The body of a response is `unknown` until it is checked here. */
function readExercisesOfTheList(body: unknown): ExerciseOfTheList[] {
  if (!Array.isArray(body)) {
    throw new Error('GET /api/exercises did not return a list');
  }
  return body.map((exercise: unknown) => {
    if (
      typeof exercise !== 'object' ||
      exercise === null ||
      !('subjectName' in exercise) ||
      typeof exercise.subjectName !== 'string' ||
      !('title' in exercise) ||
      typeof exercise.title !== 'string'
    ) {
      throw new Error('GET /api/exercises returned an exercise with no subject name or no title');
    }
    return { subjectName: exercise.subjectName, title: exercise.title };
  });
}

test('the list shows every exercise of the server under its subject', async ({ page, request }) => {
  const response = await request.get('/api/exercises');
  const exercises = readExercisesOfTheList(await response.json());
  const subjectNames = [...new Set(exercises.map((exercise) => exercise.subjectName))];
  expect(exercises).toHaveLength(5);
  expect(subjectNames).toHaveLength(3);

  await page.goto('/');

  // A list of texts also checks the count and the order: one heading and one list per subject.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(subjectNames);
  const listsOfSubjects = page.getByRole('list');
  await expect(listsOfSubjects).toHaveCount(subjectNames.length);
  for (const [position, subjectName] of subjectNames.entries()) {
    const titlesOfSubject = exercises
      .filter((exercise) => exercise.subjectName === subjectName)
      .map((exercise) => exercise.title);
    await expect(listsOfSubjects.nth(position).getByRole('link')).toHaveText(titlesOfSubject);
  }
});

test('a click on an exercise opens its screen with its instructions', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('link', { name: 'משוואה', exact: true }).click();

  await expect(page).toHaveURL(/\/exercise\/equation-1$/);
  await expect(page.getByText('פתרו את המשוואה: 3x + 4 = 19')).toBeVisible();
});
