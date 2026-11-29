import type { Llm, LlmJsonSchema } from '../../server/engine/llm';

/**
 * What the fake LLM always says. The specs assert on it, and it holds no digit, so the solution of
 * an exercise can never be in it.
 */
export const knownMessage = 'מה הצעד הבא שלכם?';

/** The fields that a schema asks for; an empty object when it names none. */
function propertiesOf(jsonSchema: LlmJsonSchema): object {
  const { properties } = jsonSchema.schema;
  return typeof properties === 'object' && properties !== null ? properties : {};
}

/** How many criteria a schema asks to judge; null when it asks for none. */
function criteriaCountOf(properties: object): number | null {
  if (!('criteriaMet' in properties)) {
    return null;
  }
  const { criteriaMet } = properties;
  if (
    typeof criteriaMet !== 'object' ||
    criteriaMet === null ||
    !('minItems' in criteriaMet) ||
    typeof criteriaMet.minItems !== 'number'
  ) {
    throw new Error('The schema asks for a judgement and does not say how many criteria it has');
  }
  return criteriaMet.minItems;
}

/**
 * An object that implements the interface of `llm.ts`, for the E2E tests only: the product code
 * has no fake path. It answers from the request alone and keeps no count, so tests that run side
 * by side on one server never change each other's replies. Like a real model under a strict
 * schema, it returns exactly the fields that the schema asks for.
 */
export const fakeLlm: Llm = {
  async generateJson(_messages, jsonSchema) {
    const properties = propertiesOf(jsonSchema);
    const criteriaCount = criteriaCountOf(properties);
    return {
      // Every answer is fit for a classroom and is an attempt at the exercise.
      ...('appropriate' in properties ? { appropriate: true } : {}),
      ...('isAttempt' in properties ? { isAttempt: true } : {}),
      // The first criterion met and the others not: an answer that the LLM judges stays `partial`.
      ...(criteriaCount === null
        ? {}
        : {
            criteriaMet: Array.from(
              { length: criteriaCount },
              (_criterion, position) => position === 0,
            ),
          }),
      ...('message' in properties ? { message: knownMessage } : {}),
    };
  },
};
