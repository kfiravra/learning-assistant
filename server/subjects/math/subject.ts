import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Subject } from '../subject';
import { checkAnswer, revealsSolution } from './validator';

export const mathSubject: Subject = {
  id: 'math',
  name: 'מתמטיקה',
  // The path starts at this file, not at the working directory.
  guidelines: readFileSync(path.join(import.meta.dirname, 'guidelines.md'), 'utf8'),
  // An exercise holds its equation and never its solution: the validator computes it.
  exercises: [
    {
      id: 'equation-1',
      title: 'משוואה',
      instructions: 'פתרו את המשוואה: 3x + 4 = 19',
      equation: '3x + 4 = 19',
    },
    {
      id: 'addition-1',
      title: 'חיבור',
      instructions: 'חשבו: 47 + 38',
      equation: 'x = 47 + 38',
    },
    {
      id: 'subtraction-1',
      title: 'חיסור',
      instructions: 'חשבו: 92 - 57',
      equation: 'x = 92 - 57',
    },
  ],
  checkAnswer,
  revealsSolution,
};
