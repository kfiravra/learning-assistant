import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Subject } from '../subject';

// No checkAnswer and no revealsSolution: code cannot tell a hint from an explanation in free
// Hebrew text. The protection here is the tutor rules, the guidelines and the help level.
export const scienceSubject: Subject = {
  id: 'science',
  name: 'מדעים',
  // The path starts at this file, not at the working directory.
  guidelines: readFileSync(path.join(import.meta.dirname, 'guidelines.md'), 'utf8'),
  exercises: [
    {
      id: 'evaporation-1',
      title: 'התאדות',
      instructions: 'הסבירו מדוע מים מתאדים מהר יותר כשהטמפרטורה עולה.',
      criteria: [
        'The answer says that heat gives the water particles more energy or faster movement.',
        'The answer says that more particles then escape from the liquid into the air.',
      ],
      // No `criteriaMayBeNamed`: here the criteria are the explanation itself.
    },
  ],
};
