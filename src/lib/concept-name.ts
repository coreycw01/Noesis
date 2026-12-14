export const CONCEPT_NAME_WORD_LIMIT = 5;

export function conceptNameFits(value: string) {
  const words = value.trim().split(/[\s_-]+/u).filter(Boolean);
  return Boolean(words[0]) && words.length <= CONCEPT_NAME_WORD_LIMIT;
}
