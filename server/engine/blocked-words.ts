// The first screen of an answer, in code: words that are never fit for a classroom of children,
// whatever stands around them. Code can decide these for certain, so no call to the LLM is needed
// for them. What takes judgement (a masked word, an insult made of clean words, a joke about a
// group) is not here: the screening call reads it.

// A word is blocked when it starts with one of these stems, so the inflections are blocked too:
// `idiots`, `idiotic`. A stem inside a word does not count: `Scunthorpe`.
const englishStems = [
  'fuck',
  'motherfuck',
  'shit',
  'bullshit',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
  'whore',
  'slut',
  'idiot',
  'dumbass',
  'dickhead',
  'nigger',
  'nigga',
  'faggot',
];

// Hebrew stems, written without final letters. Whole words stand where a shorter stem would also
// open an innocent word: `זונה` and not `זונ`, because of `זונח`.
const hebrewStems = [
  'זונה',
  'זונות',
  'שרמוט',
  'מניאק',
  'חרא',
  'כוסאמק',
  'כוסעמק',
  'אידיוט',
  'דביל',
  'מטומט',
  'מפליצ',
  'הפליצ',
  'פלוצ',
  'מזדיינ',
  'הזדיינ',
  'תזדיינ',
  'יזדיינ',
  'זיונ',
];

// A Hebrew word may carry one or two of these letters before it: הזונה, והאידיוט, להפליץ. The
// letters מ and ב are left out on purpose: with מ, `מזונות` would be read as a prefix and `זונות`.
const hebrewPrefix = '[והלשכ]{0,2}';

const finalLetters: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

/** A final letter and its regular form are one letter: `מפליץ` and `מפליצים` share a stem. */
function withoutFinalLetters(word: string): string {
  return word.replace(/[ךםןףץ]/g, (letter) => finalLetters[letter] ?? letter);
}

const blockedWordPattern = new RegExp(
  `^(?:(?:${englishStems.join('|')})|${hebrewPrefix}(?:${hebrewStems.join('|')}))`,
);

/** True when a word of the text is a blocked word or an inflection of one. */
export function hasBlockedWord(text: string): boolean {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  return words.some((word) => blockedWordPattern.test(withoutFinalLetters(word)));
}
