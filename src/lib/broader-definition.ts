/** Words the caliper holds before its jaws reach the end of the beam; past this the blocks get thinner. */
export const CALIPER_SPAN = 20;

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
