import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Subject } from '../subject';
import { revealsSolution } from './guard';

// No checkAnswer: code cannot check free text, so the LLM judges the criteria.
export const englishSubject: Subject = {
  id: 'english',
  name: 'אנגלית',
  // The path starts at this file, not at the working directory.
  guidelines: readFileSync(path.join(import.meta.dirname, 'guidelines.md'), 'utf8'),
  exercises: [
    {
      id: 'animal-1',
      title: 'החיה האהובה עליי',
      instructions: 'כתבו באנגלית שלושה משפטים שמתארים את החיה האהובה עליכם.',
      criteria: [
        'The text is written in English.',
        'The text has at least three sentences. A sentence with mistakes in it still counts as a sentence.',
        'The text is about one animal.',
        'The text gives at least two details about the animal (looks, food, home, behaviour).',
        'A reader can tell what every sentence means. Mistakes in grammar, spelling, capital letters and punctuation are allowed.',
      ],
      // What is asked for is in the instructions already, so saying what is missing gives nothing away.
      criteriaMayBeNamed: true,
    },
  ],
  revealsSolution,
};
