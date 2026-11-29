import type { Llm, LlmJsonSchema } from '../../server/engine/llm';

/**
 * What the fake LLM always says. The specs assert on it, and it holds no digit, so the solution of
 * an exercise can never be in it.
 */
export const knownMessage = 'מה הצעד הבא שלכם?';

/** How many criteria a schema asks to judge; null when it asks for a message only. */
function criteriaCountOf(jsonSchema: LlmJsonSchema): number | null {
  const { properties } = jsonSchema.schema;
  if (typeof properties !== 'object' || properties === null || !('criteriaMet' in properties)) {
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
 * by side on one server never change each other's replies.
 */
export const fakeLlm: Llm = {
  async generateJson(_messages, jsonSchema) {
    const criteriaCount = criteriaCountOf(jsonSchema);
    if (criteriaCount === null) {
      return { message: knownMessage };
    }
    // The first criterion met and the others not: an answer that the LLM judges stays `partial`.
    const criteriaMet = Array.from(
      { length: criteriaCount },
      (_criterion, position) => position === 0,
    );
    return { criteriaMet, message: knownMessage };
  },
};
