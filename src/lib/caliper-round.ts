import type { AiContextEnvelope, ContextualAiAction } from './contextual-ai';
import { aiHistoryEntry, CONTEXTUAL_AI_POLICIES } from './contextual-ai';
import { CALIPER_SHELF, type CaliperShelfRound } from './caliper-shelf';
import { appendAiReviewHistory } from './collection-integrity';
import { boundaryCases, boundaryNumbering, type BoundaryZone } from './concept-boundary-findings';
import { answersFor, clip, readBoardReplies, same, sameSource, whose, type BoardReply, type PieceOrigin, type RoundPiece, type RoundRecord, type Supplied } from './instrument-round';
import type { CollectionReference } from './product-records';
import { ROOM_FINDING_PROMPT_LIMIT, type RoomFinding } from './room-findings';
import type { Concept } from './types';

/**
 * One round of the Caliper: what do I really mean by this?
 *
 * Every case gets two answers. The first is the person's own: is this one? The
 * second is the wording's: read word for word, does it let this in? Where the
 * two part, something has to give, and it can be either one: the wording, or
 * the person's mind about the case.
 *
 * The board never says what a word means. Agreement only shows that the wording
 * has survived the cases it has met.
 */
export const CALIPER_GAME = 'The caliper';
export const CALIPER_CASE_LIMIT = 8;
export const CALIPER_LINE_LIMIT = 900;
/** How many saved cases a Concept opens with, leaving room for new ones. */
export const CONCEPT_CASE_LIMIT = 6;

export type Side = 'in' | 'out' | 'edge';
export interface CaliperCase extends RoundPiece {
  /** What the person says. */
  mine: Side | null;
  /** What the wording says, and the wording it was read under. */
  says: Side | null;
  under?: string;
  /** What the wording before this one said. */
  before?: Side | null;
  /** Someone else’s words as they first stood, so a typo mended does not make them the person’s. */
  was?: Supplied;
}
export interface CaliperRound {
  source?: { type: 'concept'; id: string; title: string };
  shelf?: string;
  word: string;
  wording: string;
  wordingFrom?: PieceOrigin;
  /** The wording this round began with. */
  first: string;
  /** Whose that first wording was, when it was not the person’s. */
  firstFrom?: PieceOrigin;
  /** Cases ticked as moving under the new words, before they are moved. */
  picked?: string[];
  /** The new words have been read against every case at once. */
  swept?: boolean;
  /** A definition written on the Concept page mid-round, which the person chose to replace. */
  over?: string;
  /** The first wording came from somewhere, so editing the plate is already a change to it. */
  held?: boolean;
  /** The wording last saved on the Concept from this round. */
  filed?: string;
  /** New words being tried, not yet on the caliper. */
  draft?: string;
  ideas?: { wording?: Supplied };
  cases: CaliperCase[];
  /** The caliper has been closed on the cases. */
  measuring?: boolean;
  /** The person chose to leave the clashes that remain. */
  left?: boolean;
  edit?: { from: string; text: string };
  when?: string;
  saved?: boolean;
}

export const newCase = (id: string, text: string, from: PieceOrigin = 'you', mine: Side | null = null): CaliperCase => ({ id, text: clip(text), from, mine, says: null });
export const emptyCaliper = (word = '', wording = ''): CaliperRound => ({ word: clip(word, 80), wording: clip(wording), first: clip(wording), cases: [] });

export const shelfCaliper = (round: CaliperShelfRound): CaliperRound => ({
  ...emptyCaliper(round.word, round.wording), shelf: round.id, wordingFrom: 'example', firstFrom: 'example', held: true, ideas: { wording: { text: round.wording, from: 'example' } },
  cases: round.cases.map((item, index) => newCase(`shelf-${index}`, item.text, 'example')),
});
export const caliperShelfRound = (round: CaliperRound) => CALIPER_SHELF.find((entry) => entry.id === round.shelf);
export const nextCaliperShelf = (played: readonly string[]) => CALIPER_SHELF.find((entry) => !played.includes(entry.id)) ?? CALIPER_SHELF[played.length % CALIPER_SHELF.length];

const ZONE_SIDE: Record<BoundaryZone, Side> = { fits: 'in', edge: 'edge', outside: 'out' };
const SIDE_ZONE: Record<Side, BoundaryZone> = { in: 'fits', edge: 'edge', out: 'outside' };

type SavedConcept = Pick<Concept, 'id' | 'name' | 'description' | 'examples' | 'counterexamples' | 'edgeCases'>;
/** A Concept opens with its own definition and the cases already sorted on it, each where the person last put it. */
export function caliperFromConcept(concept: SavedConcept): CaliperRound {
  const cases = boundaryCases(concept);
  // One from each side in turn, so a long list cannot crowd the others out.
  const list = Array.from({ length: CONCEPT_CASE_LIMIT }, (_, index) => (['fits', 'outside', 'edge'] as const).flatMap((zone) => cases[zone][index] ? [{ text: cases[zone][index], mine: ZONE_SIDE[zone] }] : [])).flat().slice(0, CONCEPT_CASE_LIMIT);
  const wording = concept.description?.trim() ?? '';
  return {
    ...emptyCaliper(concept.name, wording), wording, first: wording, held: true,
    source: { type: 'concept', id: concept.id, title: concept.name },
    cases: list.map((item, index) => ({ ...newCase(`saved-${index}`, item.text, 'record', item.mine), text: item.text })),
  };
}
export const caliperSource = (round: CaliperRound): CollectionReference | undefined => round.source && { type: 'concept', id: round.source.id };

const key = (round: CaliperRound) => same(round.wording);
export const isStale = (round: CaliperRound, item: CaliperCase) => Boolean(item.says) && item.under !== key(round);
/** The wording and the person part on this one. A case they could not place themselves cannot clash. */
export const clashes = (item: CaliperCase) => Boolean(item.says) && item.mine !== null && item.mine !== 'edge' && item.says !== item.mine;
export const clashing = (round: CaliperRound) => round.cases.filter(clashes);
/**
 * The clash set beside a case the wording treats the same way and the person
 * does not. Whatever separates those two is what the wording is missing.
 */
export function besideClash(round: CaliperRound, clash: CaliperCase): CaliperCase | undefined {
  const other = round.cases.filter((item) => item.id !== clash.id && item.mine === (clash.mine === 'in' ? 'out' : 'in'));
  return other.find((item) => item.says === clash.says) ?? other[0];
}

/** What a card is waiting to be asked. */
export const asksOf = (round: CaliperRound, item: CaliperCase): 'mine' | 'says' | null =>
  !item.mine ? 'mine' : round.measuring && (!item.says || isStale(round, item)) ? 'says' : null;
/** Where it lies: by the person's own answer first, and by the wording's once the caliper is closed. */
export const lies = (round: CaliperRound, item: CaliperCase): Side | null => round.measuring ? item.says : item.mine;

const patch = (round: CaliperRound, id: string, next: Partial<CaliperCase>): CaliperRound =>
  ({ ...round, left: undefined, cases: round.cases.map((item) => item.id === id ? { ...item, ...next } : item) });
export const judge = (round: CaliperRound, id: string, mine: Side | null) => patch(round, id, { mine });
export function measure(round: CaliperRound, id: string, says: Side | null): CaliperRound {
  const item = round.cases.find((entry) => entry.id === id);
  if (!item) return round;
  return patch(round, id, { says, under: key(round), ...(isStale(round, item) && { before: item.says }) });
}
/** Every case the new wording has not been read against stays where it was. */
export const restStay = (round: CaliperRound): CaliperRound =>
  ({ ...round, cases: round.cases.map((item) => isStale(round, item) ? { ...item, before: item.says, under: key(round) } : item) });
/** The person gives way to the wording. */
/** Every case read at once: those picked change sides, the rest stay. One the old words said nothing about is asked on its own. */
export function sweep(round: CaliperRound): CaliperRound {
  const picked = round.picked ?? [];
  const now = round.cases.filter((item) => isStale(round, item)).reduce((next, item) =>
    !picked.includes(item.id) ? measure(next, item.id, item.says) : item.says === 'edge' ? next : measure(next, item.id, item.says === 'in' ? 'out' : 'in'), round);
  return { ...now, picked: undefined, swept: true };
}
/** What still needs an answer, in the order to ask it: a case never sorted, one never read, then those the new words may move. */
export const toAsk = (round: CaliperRound) => {
  const rank = (item: CaliperCase) => asksOf(round, item) === 'mine' ? 0 : isStale(round, item) ? 2 : 1;
  return round.cases.filter((item) => asksOf(round, item)).sort((one, two) => rank(one) - rank(two));
};
export const goWithWording = (round: CaliperRound, id: string): CaliperRound => {
  const item = round.cases.find((entry) => entry.id === id);
  return item?.says ? patch(round, id, { mine: item.says }) : round;
};
export function reword(round: CaliperRound, text: string, from: PieceOrigin): CaliperRound {
  const wording = text.replace(/\s+/g, ' ').trim();
  const { draft: _, ...rest } = round;
  return !wording || wording === round.wording ? rest : { ...rest, wording, wordingFrom: from, left: undefined, picked: undefined, swept: undefined };
}
/** New words make it another case, so both answers are asked again. */
export function recase(round: CaliperRound, id: string, text: string): CaliperRound {
  const line = clip(text);
  return !line || round.cases.some((item) => item.text === line) ? round
    : { ...round, left: undefined, cases: round.cases.map((item) => {
      if (item.id !== id) return item;
      const was = item.was ?? (item.from === 'noesis' || item.from === 'example' ? { text: item.text, from: item.from } : undefined);
      return { ...newCase(id, line, whose(was, line)), ...(was && { was }) };
    }) };
}
/** Cases that changed sides under the newest wording. */
export const moved = (round: CaliperRound) => round.cases.filter((item) => item.before && item.says && !isStale(round, item) && item.before !== item.says);

export type CaliperStep = 'word' | 'define' | 'cases' | 'sort' | 'close' | 'measure' | 'fix' | 'keep';
export function caliperStep(round: CaliperRound): CaliperStep {
  if (!round.word.trim()) return 'word';
  if (!round.wording.trim()) return 'define';
  if (round.cases.length < 2) return 'cases';
  if (round.cases.some((item) => !item.mine)) return 'sort';
  if (!round.measuring) return 'close';
  if (round.cases.some((item) => asksOf(round, item))) return 'measure';
  return clashing(round).length && !round.left ? 'fix' : 'keep';
}

const some = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** What the cases have shown, counted and nothing more. */
export function caliperVerdict(round: CaliperRound): string {
  const [clash, unsure] = [clashing(round).length, round.cases.filter((item) => item.mine === 'edge').length];
  if (clash) return `${some(clash, 'case still doesn’t fit', 'cases still don’t fit')} your wording. That’s worth knowing, and you can leave it there.`;
  const sure = round.cases.length - unsure;
  if (!sure) return 'You couldn’t place any of these yourself, so they can’t test the wording. Try one you’re sure about.';
  return `You and your wording agree on ${sure === round.cases.length ? `all ${sure}` : some(sure, 'case', 'cases')}${unsure ? `, and ${unsure} you can’t place yet` : ' cases'}. That doesn’t prove it. It hasn’t met one that breaks it.`;
}

/** Where we would read a made-up round's own wording differently. Said only once they have read it themselves. */
export function shelfReadings(round: CaliperRound): string[] {
  const shelf = caliperShelfRound(round);
  if (!shelf || same(shelf.wording) !== key(round)) return [];
  const words: Record<Side, string> = { in: 'it lets this in', out: 'it keeps this out', edge: 'it doesn’t say' };
  return shelf.cases.flatMap(({ text, reads }) => {
    const item = round.cases.find((entry) => entry.text === text);
    return reads && item?.says && item.says !== reads ? [`“${text}” Word for word, we’d say ${words[reads]}.`] : [];
  });
}

/** “Discipline is …”: a definition already written as a sentence about the word. */
export const startsWithWord = (round: Pick<CaliperRound, 'word' | 'wording'>) => same(round.wording).startsWith(`${same(round.word)} `);
export const bare = (text: string) => text.trim().replace(/[.\s]+$/, '');
const IDEA = ' (Noesis’s idea)';
const before = (text: string, from?: PieceOrigin) => from === 'example' ? `The example said “${text}”.` : from === 'noesis' ? `Before, it was “${text}”${IDEA}.` : `Before, I said “${text}”.`;
export function caliperLine(round: CaliperRound): string {
  if (caliperStep(round) !== 'keep') return '';
  const loose = clashing(round)[0];
  const unsure = round.cases.find((item) => item.mine === 'edge');
  const parts = [
    `${startsWithWord(round) ? `My definition of “${bare(round.word)}”:` : `By “${bare(round.word)}” I mean`} “${bare(round.wording)}”${round.wordingFrom === 'noesis' ? IDEA : ''}.`,
    same(round.first) !== key(round) && round.first.trim() ? before(clip(bare(round.first), 240), round.firstFrom) : '',
    loose ? `It still doesn’t fit “${clip(bare(loose.text), 160)}”.` : unsure ? `I still can’t place “${clip(bare(unsure.text), 160)}”.` : '',
  ].filter(Boolean);
  return clip(parts.join(' '), CALIPER_LINE_LIMIT);
}
export function caliperContext(round: CaliperRound): string {
  const credit = round.wordingFrom === 'noesis' ? ' The wording came from Ask Noesis.' : '';
  return `Word: ${clip(round.word, ROOM_FINDING_PROMPT_LIMIT - 80)}.${credit}${round.shelf ? ' A made-up round.' : ''}`;
}
export const packCaliper = ({ shelf, word, wording, wordingFrom, first, firstFrom, over, ideas, cases }: CaliperRound) =>
  JSON.stringify({ shelf, word, wording, wordingFrom, first: clip(first), firstFrom, over: over && clip(over), ideas, cases: cases.map(({ text, from, mine }, index) => ({ id: `kept-${index}`, text, from, mine, says: null })) });

export function readCaliper(value: string | null): CaliperRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as CaliperRound;
    return round && [round.word, round.wording, round.first].every((text) => typeof text === 'string')
      && Array.isArray(round.cases) && round.cases.every((item) => !!item && typeof item.id === 'string' && typeof item.text === 'string') ? round : null;
  } catch { return null; }
}

/* ---------- Coming back to a word ---------- */

export const WORD_RESULTS = [
  { id: 'fits', label: 'It still fits' },
  { id: 'broke', label: 'This one breaks it' },
  { id: 'unsure', label: 'I can’t tell yet' },
] as const;
const isKeptWord = (finding: RoomFinding) => finding.game === CALIPER_GAME && finding.kind === 'boundary' && finding.prompt.startsWith('Word: ');
export const wordAnswers = (findings: readonly RoomFinding[], kept: RoomFinding) => answersFor(findings, kept, CALIPER_GAME);
/** Words kept and not yet looked at again, newest first. A newer wording of the same word stands in for the older one. */
export function waitingWords(findings: readonly RoomFinding[]) {
  const seen = new Set<string>();
  return findings.filter((finding) => {
    if (!isKeptWord(finding)) return false;
    const name = keptName(finding);
    if (seen.has(name)) return false;
    seen.add(name);
    return !wordAnswers(findings, finding).some((answer) => WORD_RESULTS.some((result) => result.id !== 'unsure' && answer.text.startsWith(result.label)));
  });
}
export const waitingFor = (findings: readonly RoomFinding[], source: CollectionReference) => waitingWords(findings).filter((finding) => sameSource(finding, source));
export const keptWord = (finding: RoomFinding) => readCaliper(finding.round ?? null)?.word ?? finding.prompt.replace(/^Word: /, '').replace(/\..*$/, '');
export const keptWording = (finding: RoomFinding) => {
  const round = readCaliper(finding.round ?? null);
  return !round ? finding.text : `${bare(round.wording)}${round.wordingFrom === 'noesis' ? IDEA : ''}`;
};
export const isMadeUpWord = (finding: RoomFinding) => / A made-up round\.$/.test(finding.prompt);

/** Everything kept about this word, newest first. A Concept is known by its id, a word by what it says. */
const nameOf = (word: string, madeUp: boolean, source?: CollectionReference) => source ? source.id : `${madeUp}|${same(word)}`;
const keptName = (finding: RoomFinding) => nameOf(keptWord(finding), isMadeUpWord(finding), finding.source);
const keepings = (findings: readonly RoomFinding[], name: string) => findings.filter((finding) => isKeptWord(finding) && keptName(finding) === name);
type Named = Pick<CaliperRound, 'word' | 'source' | 'shelf'>;
export const latestKept = (findings: readonly RoomFinding[], round: Named): RoomFinding | undefined => keepings(findings, nameOf(round.word, Boolean(round.shelf), caliperSource(round as CaliperRound)))[0];
/** What was said each time the word was looked at again, over every time it was kept. */
export const allWordAnswers = (findings: readonly RoomFinding[], kept: RoomFinding) => keepings(findings, keptName(kept)).flatMap((finding) => wordAnswers(findings, finding));

export interface PastWording { text: string; date?: string; page?: boolean }
/** Every wording this word has had, oldest first, with any written on the Concept page in between. */
export function wordingHistory(findings: readonly RoomFinding[], round: Named): PastWording[] {
  const list: (PastWording & { raw: string })[] = [];
  const put = (raw: string | undefined, entry: Omit<PastWording, 'text'>, from?: PieceOrigin) => {
    const text = bare(raw ?? '');
    if (text && same(text) !== same(list.at(-1)?.raw ?? '')) list.push({ ...entry, raw: text, text: `${text}${from === 'noesis' ? IDEA : from === 'example' ? ' (the example)' : ''}` });
  };
  for (const finding of keepings(findings, nameOf(round.word, Boolean(round.shelf), caliperSource(round as CaliperRound))).reverse()) {
    const was = readCaliper(finding.round ?? null);
    put(was?.first, { page: Boolean(finding.source && list.length) }, was?.firstFrom);
    put(was?.over, { page: true });
    put(keptWording(finding), { date: finding.dateCreated }, was?.wordingFrom);
  }
  return list.map(({ raw: _, ...entry }) => entry);
}

/** The same word kept for another day, with the case that came up since still to be sorted. */
export function keepLooking(kept: RoomFinding, text: string, id: string): string | undefined {
  const was = readCaliper(kept.round ?? null);
  const fresh = text.trim() && was && was.cases.length < CALIPER_CASE_LIMIT && !was.cases.some((item) => item.text === clip(text));
  return fresh ? packCaliper({ ...was, cases: [...was.cases, newCase(id, text)] }) : kept.round;
}

/** The kept word on the board again, with its cases and the new one waiting. A Concept’s own definition wins if it has moved on since. */
export function measureAgain(kept: RoomFinding, text: string, id: string, concept?: Pick<Concept, 'id' | 'name' | 'description'>): CaliperRound {
  const was = readCaliper(kept.round ?? null);
  const saved = concept?.description?.trim();
  const newer = Boolean(saved) && saved !== was?.wording;
  const round: CaliperRound = {
    ...(was ?? emptyCaliper(keptWord(kept))), held: true, first: was?.wording ?? '', firstFrom: was?.wordingFrom,
    ...(newer && { wording: saved!, first: saved!, wordingFrom: undefined, firstFrom: undefined, ideas: undefined }),
    ...(concept && { source: { type: 'concept' as const, id: concept.id, title: concept.name } }),
  };
  const cases = round.cases.slice(0, text.trim() ? CALIPER_CASE_LIMIT - 1 : CALIPER_CASE_LIMIT);
  return { ...round, cases: text.trim() && !cases.some((item) => item.text === clip(text)) ? [...cases, newCase(id, text)] : cases };
}

/* ---------- Saving on a Concept ---------- */

/** The Concept's definition, if it was changed somewhere else after this round began. Empty if it was cleared. */
export function newerDefinition(concept: Pick<Concept, 'description'> | undefined, round: CaliperRound): string | null {
  if (!concept) return null;
  const now = concept.description?.trim() ?? '';
  return now === round.over || now === round.first.trim() || now === round.filed || now === round.wording.trim() ? null : now;
}
/** Start from the newer definition with the same cases, or go on with this one and know what it replaces. */
export const takeNewer = (round: CaliperRound, now: string): CaliperRound => ({ ...round, wording: now, first: now, wordingFrom: undefined, firstFrom: undefined, ideas: undefined, draft: undefined, left: undefined, filed: undefined, over: undefined, picked: undefined, swept: undefined });
export const keepOverNewer = (round: CaliperRound, now: string): CaliperRound => ({ ...round, over: now });

/**
 * What the round changes on the Concept: the definition if it was reworded, and
 * each case under the side the person gave it. A case nobody judged is left out.
 */
export function caliperPatch(concept: Concept, round: CaliperRound, withCases: boolean): Partial<Concept> {
  const now = concept.description?.trim() ?? '';
  if (newerDefinition(concept, round) !== null) throw new Error('This definition changed while the round was open. Say which one to go on with, at the top.');
  const change: Partial<Concept> = round.wording.trim() === now ? {} : {
    description: round.wording.trim(),
    ...(round.wordingFrom === 'noesis' && { aiReviewHistory: appendAiReviewHistory(concept.aiReviewHistory, aiHistoryEntry({ action: 'caliper_shorter_definition', title: '' }, round.wording)) }),
  };
  const judged = round.cases.filter((item): item is CaliperCase & { mine: Side } => Boolean(item.mine));
  if (!withCases || !judged.length) return change;
  const next = boundaryCases(concept);
  const reasons = { ...concept.caseReasons };
  for (const { text, mine, from } of judged) {
    const zone = SIDE_ZONE[mine];
    if (next[zone].includes(text)) continue;
    for (const side of ['fits', 'edge', 'outside'] as const) next[side] = next[side].filter((item) => item.toLowerCase() !== text.toLowerCase());
    next[zone] = [...next[zone], text];
    if (from === 'noesis' && !reasons[text]?.trim()) reasons[text] = 'A case Noesis suggested';
  }
  return { ...change, ...boundaryNumbering(concept, next).patch, examples: next.fits, edgeCases: next.edge, counterexamples: next.outside, caseReasons: reasons };
}
/** How many cases saving would add or move, so it can be said before it happens. */
export function casesToFile(concept: Pick<Concept, 'examples' | 'edgeCases' | 'counterexamples'>, round: CaliperRound) {
  const cases = boundaryCases(concept);
  return round.cases.filter((item) => item.mine && !cases[SIDE_ZONE[item.mine]].includes(item.text)).length;
}

/* ---------- Ask Noesis on the board ---------- */

export type CaliperAsk = 'case' | 'nearby' | 'shorter' | 'ask';
export const CALIPER_ASKS: Record<CaliperAsk, { label: string; action: ContextualAiAction }> = {
  case: { label: 'Give me a boundary case', action: 'caliper_boundary_case' },
  nearby: { label: 'Compare this with a nearby idea', action: 'caliper_nearby_idea' },
  shorter: { label: 'Try a shorter definition', action: 'caliper_shorter_definition' },
  ask: { label: 'Ask my own question', action: 'caliper_own_question' },
};
export function caliperAskWaits(ask: CaliperAsk, round: CaliperRound, stuck: boolean): string | null {
  if (!round.word.trim() || !round.wording.trim()) return 'Say what you mean first.';
  if (ask === 'ask') return null;
  if (ask === 'shorter') return round.measuring && !round.cases.some((item) => asksOf(round, item)) || stuck ? null : 'Measure your cases first, or say you’re stuck.';
  return (round.cases.length < 2 || round.cases.some((item) => !item.mine)) && !stuck ? 'Sort your own cases first, or say you’re stuck.' : null;
}
const MINE: Record<Side, string> = { in: 'The user counts it', out: 'The user does not count it', edge: 'The user cannot tell' };
const SAYS: Record<Side, string> = { in: 'the wording lets it in', out: 'the wording keeps it out', edge: 'the wording does not say' };
/** Exactly what is sent, line for line, so the person can read it first. */
export const caliperMemory = (round: CaliperRound): string[] => [
  `Word: ${round.word.trim()}`,
  `Wording: ${round.wording.trim() || 'not written yet'}`,
  ...(same(round.first) !== key(round) && round.first.trim() ? [`Earlier wording: ${round.first.trim()}`] : []),
  ...round.cases.map((item) => `Case: ${item.text}${item.mine ? ` (${MINE[item.mine]}${item.says && !isStale(round, item) ? `; ${SAYS[item.says]}` : ''})` : ' (not sorted yet)'}`),
];
export function caliperEnvelope(ask: CaliperAsk, round: CaliperRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = CALIPER_ASKS[ask];
  return {
    ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'caliper-round',
    itemMemory: caliperMemory(round),
    linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined,
    reasoningDepth: depth,
  };
}
const REPLY_CAP: Record<CaliperAsk, number> = { case: 2, nearby: 1, shorter: 1, ask: 1 };
export const readCaliperReplies = (ask: CaliperAsk, content: string, records: readonly RoundRecord[]): BoardReply[] => readBoardReplies(REPLY_CAP[ask], content, records);
