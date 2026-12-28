import { CHAIRS_SHELF, type ChairsShelfRound } from './chairs-shelf';
import { CONTEXTUAL_AI_POLICIES, type AiContextEnvelope, type ContextualAiAction } from './contextual-ai';
import { answersFor, clip, readBoardReplies, same, sameSource, type BoardReply, type PieceOrigin, type RoundRecord, type Supplied } from './instrument-round';
import { SURE, type Sure } from './ladder-round';
import type { CollectionReference } from './product-records';
import type { PieceRecord } from './record-pieces';
import { KEPT_AGAIN, ROOM_FINDING_PROMPT_LIMIT, type RoomFinding } from './room-findings';
import type { Media, Question } from './types';

/**
 * Two Chairs. Say your side, sit in the other chair and guess theirs, then hear
 * what they really said and find what the guess missed.
 *
 * Imagining someone's side does not make a person better at knowing it; hearing
 * from them does. So the other chair stays empty until there are words of
 * theirs, a guess is called a guess to the end, and once they have been heard
 * the guess can no longer be changed to match.
 */
export const CHAIRS_GAME = 'Two chairs';
export const CHAIRS_LINE_LIMIT = 900;
export const HEARD_LIMIT = 3;
export const HEARD_TEXT_LIMIT = 600;

export interface Heard {
  id: string; text: string; from: PieceOrigin;
  /** Word for word. Without it the words are only as they were remembered, and never get quotation marks. */
  exact: boolean;
  /** The saved source a passage came out of. */
  label?: string; href?: string;
  /** The question this answered, in a made-up round. */
  asked?: string;
}
/** Whether the retelling was tried on the other person, and what came back. Never what the person hopes they would say. */
export type Nod = 'yes' | 'unsure' | 'no';
export type ChairsStep = 'who' | 'side' | 'guess' | 'hear' | 'compare' | 'say' | 'ask' | 'keep';
type Settled = Exclude<ChairsStep, 'who' | 'keep'>;

export interface ChairsRound {
  source?: { type: PieceRecord['type']; id: string; title: string; parent?: string };
  shelf?: string;
  who: string; matter: string;
  side: string; sideFrom?: PieceOrigin;
  guess: string; guessFrom?: PieceOrigin; sure: Sure | null;
  heard: Heard[];
  /** Their words have been seen, so the guess stays as it was even if those words are taken out again. */
  locked?: boolean;
  /** What is being typed in as theirs, before it is put in the chair. */
  typing?: { text: string; exact: boolean };
  /** When this round began. Rounds kept before then are the earlier ones. */
  started?: string;
  /** A saved passage kept face down until the guess is in. */
  sealed?: Heard;
  /** The parts of their words the guess never touched, as `heard id:part`. */
  missed: string[];
  /** They were heard, and still did not give their reason. */
  unsaid?: boolean;
  back: string; backFrom?: PieceOrigin; nod: Nod | null;
  ask: string; askFrom?: PieceOrigin;
  /** They decided not to ask. */
  quiet?: boolean;
  /** The kept question these words answer. It goes on waiting until this round is kept. */
  answers?: string;
  /** Which of the words in the chair were given as that answer. */
  reply?: string;
  /** Words taken out of the chair, kept so they can go back. */
  out?: Heard[];
  /** The note this round already wrote on its Inquiry, so keeping it again rewrites that note. */
  noted?: { id: string; text: string };
  /** Where this round was last kept, so keeping it again does not leave two questions waiting. */
  keptAs?: string;
  /** Moves already made. Typing alone never moves the round on. */
  done: Settled[];
  ideas?: { guess?: Supplied; ask?: Supplied };
  when?: string; edit?: { from: string; text: string }; saved?: boolean;
}

export const emptyChairs = (who = '', matter = ''): ChairsRound =>
  ({ who: clip(who, 60), matter: clip(matter, 160), side: '', guess: '', sure: null, heard: [], missed: [], back: '', nod: null, ask: '', done: [], started: new Date().toISOString() });
export const shelfChairs = (shelf: ChairsShelfRound): ChairsRound => ({ ...emptyChairs(shelf.who, shelf.matter), shelf: shelf.id, side: shelf.side, sideFrom: 'example', done: ['side'] });
export const chairsShelfRound = (round: Pick<ChairsRound, 'shelf'>) => CHAIRS_SHELF.find((entry) => entry.id === round.shelf);
export const nextChairsShelf = (played: readonly string[]) => CHAIRS_SHELF.find((entry) => !played.includes(entry.id)) ?? CHAIRS_SHELF[played.length % CHAIRS_SHELF.length];

/** Only a highlight holds someone else's words. A thought or a question saved beside it is the person's own. */
export interface SavedQuote { key: string; text: string; source: string; who: string; sourceId: string; id: string; about?: string }
export const savedQuotes = (media: readonly Media[]): SavedQuote[] => media.flatMap((source) => (source.annotations ?? [])
  .filter((note) => note.type === 'highlight' && note.text.trim())
  .map((note) => ({ key: `annotation:${source.id}:${note.id}`, text: note.text.trim(), source: source.title, who: source.creator?.trim() || source.title, sourceId: source.id, id: note.id, about: note.conceptTags?.[0] })));
/** Passages named by who and where, so choosing one does not give away what it says. */
export const coverPassages = (records: readonly PieceRecord[], quotes: readonly SavedQuote[]): PieceRecord[] => records.map((record) => {
  const quote = quotes.find((entry) => entry.key === record.key);
  if (!quote) return record;
  const same = quotes.filter((entry) => entry.sourceId === quote.sourceId);
  return { ...record, title: `${quote.who === quote.source ? quote.source : `${quote.who}, ${quote.source}`}${quote.about ? `: on ${quote.about.toLowerCase()}` : ''}${same.length > 1 ? ` (${same.indexOf(quote) + 1})` : ''}` };
});
/** Everything saved, without the passage that is still face down, wherever else it was copied. */
export function withoutSealed(records: readonly PieceRecord[], round: ChairsRound | null): PieceRecord[] {
  const probe = round?.sealed && same(round.sealed.text).slice(0, 120);
  if (!probe) return [...records];
  // A title is cut short, so it is also given away when it is the start of the passage.
  const shows = (text: string) => { const words = same(text); return words.includes(probe) || (words.length >= 20 && same(round.sealed!.text).startsWith(words)); };
  return records.filter((record) => !shows(record.title)).map((record) => ({ ...record, pieces: record.pieces.filter((piece) => !shows(piece.text)) })).filter((record) => record.pieces.length > 0);
}
export const heardQuote = (quote: SavedQuote, id: string, href?: string): Heard => ({ id, text: clip(quote.text, HEARD_TEXT_LIMIT), from: 'record', exact: true, label: quote.source, href });

/** A round about a saved item. A saved passage arrives face down, because its words are the thing to be guessed at. */
export function chairsFromRecord(record: PieceRecord, quotes: readonly SavedQuote[] = [], href?: string): ChairsRound {
  const quote = record.type === 'annotation' ? quotes.find((entry) => entry.key === record.key) : undefined;
  // A Concept or a Source says what the thing is, which is not the person's side of anything.
  const claim = quote || record.type === 'concept' || record.type === 'source' ? '' : record.pieces.find((piece) => piece.role === 'claim' || (record.type === 'annotation' && piece.role === 'passage'))?.text ?? '';
  const source = { type: record.type, id: record.id, title: quote ? quote.source : record.title, ...(record.parent && { parent: record.parent }) };
  return { ...emptyChairs(quote?.who ?? '', quote ? `What ${quote.who} says${quote.about ? ` about ${quote.about.toLowerCase()}` : ''} in ${quote.source}` : record.title), source, side: clip(claim), sideFrom: claim ? 'record' : undefined,
    ...(quote && { sealed: heardQuote(quote, 'sealed', href) }) };
}
export const chairsSource = (round: Pick<ChairsRound, 'source'>): CollectionReference | undefined => !round.source ? undefined
  : round.source.type === 'annotation' ? (round.source.parent ? { type: 'annotation', id: round.source.id, annotationSourceId: round.source.parent } : undefined)
    : { type: round.source.type, id: round.source.id };

/* ---------- Moves ---------- */
const has = (round: ChairsRound, step: Settled) => round.done.includes(step);
export function chairsStep(round: ChairsRound): ChairsStep {
  if (!round.who.trim() || !round.matter.trim()) return 'who';
  if (!round.side.trim() || !has(round, 'side')) return 'side';
  if (!round.guess.trim() || !has(round, 'guess')) return 'guess';
  if (!has(round, 'hear')) return 'hear';
  if (round.heard.length && !has(round, 'compare')) return 'compare';
  if (round.heard.length && (!round.back.trim() || !has(round, 'say'))) return 'say';
  // Nobody made up can answer a last question, so their round ends on what we'd say.
  if (!round.shelf && (!has(round, 'ask') || (!round.ask.trim() && !round.quiet && !round.heard.length))) return 'ask';
  return 'keep';
}
export const settle = (round: ChairsRound, step: Settled): ChairsRound => ({ ...round, done: [...round.done.filter((entry) => entry !== step), step] });
export const reopen = (round: ChairsRound, step: Settled): ChairsRound => ({ ...round, done: round.done.filter((entry) => entry !== step) });
/** Which chair the person is sitting in. They go back to their own to ask, and to say it back. */
export const seatOf = (round: ChairsRound): 'mine' | 'theirs' => ({ who: 'mine', side: 'mine', guess: 'theirs', hear: 'mine', compare: 'mine', say: 'mine', ask: 'mine', keep: 'mine' } as const)[chairsStep(round)];
/** A guess cannot be changed once the answer is known. */
export const guessLocked = (round: ChairsRound) => Boolean(round.locked) || round.heard.length > 0;

/** New words change what was missed and whether the retelling still holds, so both are looked at again. The text is kept. */
const relisten = (round: ChairsRound, heard: Heard[]): ChairsRound => {
  const parts = new Set(heard.flatMap((entry) => partsOf(entry).map((part) => part.key)));
  return { ...round, heard, missed: round.missed.filter((key) => parts.has(key)), nod: null, unsaid: undefined, done: round.done.filter((entry) => entry !== 'compare' && entry !== 'say' && (entry !== 'hear' || heard.length > 0)) };
};
export function hear(round: ChairsRound, entry: Heard): ChairsRound {
  const text = clip(entry.text, HEARD_TEXT_LIMIT);
  if (!text || round.heard.length >= HEARD_LIMIT || round.heard.some((other) => same(other.text) === same(text))) return round;
  return relisten({ ...round, locked: true, out: round.out?.filter((other) => same(other.text) !== same(text)), quiet: undefined, ...(entry.id === round.sealed?.id && { sealed: undefined }) }, [...round.heard, { ...entry, text }]);
}
/** The same point with a word or two changed, so a typo put right does not lose its tick. */
const alike = (one: string, two: string) => {
  const a = new Set(same(one).split(' ')), b = new Set(same(two).split(' '));
  return [...a].filter((word) => b.has(word)).length / Math.max(a.size, b.size) >= .6;
};
/** Better words for something already heard. The old ones stay until these are in. */
export function rehear(round: ChairsRound, id: string, text: string, exact: boolean): ChairsRound {
  const was = round.heard.find((entry) => entry.id === id), now = clip(text, HEARD_TEXT_LIMIT);
  if (!was || !now || (was.text === now && was.exact === exact)) return round;
  // A tick belongs to the words it was put on, not to their place in the line.
  const next = { ...was, text: now, exact }, ticked = partsOf(was).filter((part) => round.missed.includes(part.key)).map((part) => part.text);
  const missed = [...round.missed.filter((key) => !key.startsWith(`${id}:`)), ...partsOf(next).filter((part) => ticked.some((text) => alike(text, part.text))).map((part) => part.key)];
  return relisten({ ...round, missed }, round.heard.map((entry) => entry.id === id ? next : entry));
}
export const unhear = (round: ChairsRound, id: string): ChairsRound => relisten({ ...round, out: [...round.out ?? [], ...round.heard.filter((entry) => entry.id === id)] }, round.heard.filter((entry) => entry.id !== id));

/** Their words in the pieces a person would pick up: a sentence, or a part of one. */
export interface HeardPart { key: string; text: string }
export function partsOf(entry: Heard): HeardPart[] {
  const parts = entry.text.match(/[^.!?;:,—–]+[.!?;:,—–]*["”’)]*\s*/g) ?? [entry.text];
  // "No," and "Oh." are too small to be a point of their own.
  const joined = parts.reduce<string[]>((list, part) => {
    const last = list.at(-1);
    if (last !== undefined && (last.trim().split(/\s+/).length < 3 && !/[.!?]["”’)]*\s*$/.test(last) || part.trim().split(/\s+/).length < 2)) list[list.length - 1] = last + part;
    else list.push(part);
    return list;
  }, []);
  return joined.map((text, index) => ({ key: `${entry.id}:${index}`, text: text.trim() })).filter((part) => part.text);
}
export const allParts = (round: ChairsRound) => round.heard.flatMap(partsOf);
export const missedParts = (round: ChairsRound) => allParts(round).filter((part) => round.missed.includes(part.key));
export const toggleMissed = (round: ChairsRound, key: string): ChairsRound => ({ ...round, missed: round.missed.includes(key) ? round.missed.filter((entry) => entry !== key) : [...round.missed, key] });

/* ---------- Listening for your own chair ---------- */
const OWN_CHAIR = ['but', 'just', 'only', 'obviously', 'actually', 'supposedly', 'apparently', 'refuses', 'stubborn', 'lazy', 'selfish', 'unreasonable', 'overreacting', 'dramatic', 'controlling', 'ridiculous', 'childish', 'should'];
/** Words that sound like the first chair talking, unless the other person used them. */
export function ownChairWords(round: ChairsRound): string[] {
  const theirs = new Set(round.heard.flatMap((entry) => same(entry.text).split(' ')));
  return [...new Set(same(round.back).split(' '))].filter((word) => OWN_CHAIR.includes(word) && !theirs.has(word));
}

const PLAIN = new Set('about after again also because been before being could does doesn doing don from have having here into just like more much never only other really should some that their them then there these they thing think this those want wants wanted what when where which while will with would your you know feel feels make makes keep keeps their isn aren wasn'.split(' '));
const stem = (word: string) => word.replace(/(ing|ed|es|s)$/, '');
const content = (text: string) => new Set(same(text).split(' ').filter((word) => word.length > 3 && !PLAIN.has(word)).map(stem));
const NAMES = '(lazy|selfish|stubborn|ridiculous|childish|stupid|crazy|dramatic|unreasonable)';
/** A name put on the other person, not one they might use themselves. */
const BLAME = new RegExp(`\\b((are|were) you|you (are|re|were)|be|being|act|acting) ((so|such a|this|that|just|always|really|being|a) )*${NAMES}\\b|\\b(grow up|wrong with you|your problem|even care)\\b`);
const ACCUSES = /^((why|how come)\b.*\byou\b.*\b(always|never)\b|how (can|could) you (be so|be that|even|just|possibly|not|do (that|this))\b|what (is|s) (it|up|the matter) with you\b|when (will|are) you (ever|finally|going to grow up|grow up)\b|when have you ever\b|what were you thinking$)/;
export type AskShape = 'why' | 'open' | 'check' | 'guess' | 'closed' | 'push' | 'statement';
/** What kind of answer a question leaves room for. It reads the opening words, so it can be wrong, and it never stops anyone. */
export function askShape(question: string, guess: string): AskShape | null {
  const text = question.trim(), flat = same(text);
  if (flat.split(' ').length < 2) return null;
  if (/^(why (don t|can t|won t|didn t) you|(can|could|couldn|can t|don t|didn t|won t|wouldn)( t)? you (just|even|see|understand|think|like|trust|want))/.test(flat) || ACCUSES.test(flat) || (/\byou(r|re)?\b/.test(flat) && BLAME.test(flat))) return 'push';
  if (/(did i get|have i got|have i understood|is that right|does that sound right|did i hear)/.test(flat)) return 'check';
  if (/^why\b.*\byou\b/.test(flat)) return 'why';
  const open = /^(what|how|why|when|where|who|which)\b/.test(flat) || /^(can|could|would|will) you (mind |be willing to |please )?(tell|say|describ|walk|explain|help|show)/.test(flat) || /^(tell|walk|help|describe|say) /.test(flat);
  if (!open && !text.includes('?')) return 'statement';
  if (open) return 'open';
  const mine = content(guess);
  return [...content(text)].some((word) => mine.has(word)) ? 'guess' : 'closed';
}

/* ---------- What is kept ---------- */
export const bareLine = (text: string) => text.trim().replace(/[.\s]+$/, '');
const IDEA = ' (Noesis’s idea)';
const dot = (text: string) => /[.!?…]["”’)]*$/.test(text.trim()) ? text.trim() : `${text.trim()}.`;
/** Their words with quotation marks only when they are word for word. */
export const saidLine = (who: string, entry: Heard, limit = 220) => entry.exact ? `${who} said: “${clip(entry.text, limit)}”` : `As I remember it, ${who} said: ${dot(clip(entry.text, limit))}`;

/** The other person is on the page: questions go back to the text, not to them. */
export const onPage = (round: ChairsRound) => Boolean(round.sealed) || (round.heard.length > 0 && round.heard.every((entry) => entry.from === 'record'));
/** An author on the page and a made-up person cannot be asked whether the retelling is right. */
export const canCheck = (round: ChairsRound) => !round.shelf && round.heard.some((entry) => entry.from === 'you');
/** The whole round in a few sentences. A long one is shortened evenly, never cut off at the end. */
export function chairsLine(round: ChairsRound): string {
  if (chairsStep(round) !== 'keep') return '';
  const full = lineAt(round, 1);
  return full.length <= CHAIRS_LINE_LIMIT ? full : [.8, .65, .5, .35].map((scale) => lineAt(round, scale)).find((line) => line.length <= CHAIRS_LINE_LIMIT) ?? clip(full, CHAIRS_LINE_LIMIT);
}
function lineAt(round: ChairsRound, scale: number): string {
  const cut = (text: string, limit: number) => clip(text, Math.floor(limit * scale));
  const who = round.who.trim(), credit = round.guessFrom === 'noesis' ? IDEA : '';
  const guessed = `${round.shelf ? `A made-up round with ${who}. ` : ''}I guessed${credit}: “${cut(bareLine(round.guess), 280)}”.`;
  const next = round.shelf ? '' : round.ask.trim() ? `I’ll ask: “${cut(round.ask, 280)}”${round.askFrom === 'noesis' ? IDEA : ''}` : round.quiet ? round.heard.length ? 'I’m not asking anything more.' : 'I’m leaving the chair empty.' : '';
  if (!round.heard.length) return [guessed, `I haven’t heard from ${who}, so it’s still a guess.`, next].filter(Boolean).join(' ');
  const missed = missedParts(round).map((part) => bareLine(part.text.replace(/[,;:—–]+$/, '')));
  const checked = !canCheck(round) ? '' : round.nod === 'yes' ? `, and ${who} agreed` : round.nod === 'no' ? `, though ${who} said that’s not it yet` : `, not checked with ${who}`;
  return [guessed, ...round.heard.map((entry) => saidLine(who, entry, Math.floor(360 * scale / round.heard.length))), missed.length ? `I missed: ${cut(missed.join('; '), 200)}.` : round.unsaid ? '' : 'My guess had it.',
    round.unsaid ? `${who} didn’t say why, so my guess is still a guess.` : '',
    `In my words${checked}: ${dot(cut(round.back, 280))}`, next].filter(Boolean).join(' ');
}
export const chairsContext = (round: ChairsRound) => clip(`With: ${round.who.trim()}. About: ${bareLine(round.matter)}. My side: ${bareLine(round.side)}.`, ROOM_FINDING_PROMPT_LIMIT - 20) + (round.shelf ? ' A made-up round.' : '');
/** Something still to ask waits for its answer. A made-up person will never give one. */
export const chairsKind = (round: ChairsRound) => round.ask.trim() && !round.shelf ? 'question' as const : 'answer' as const;

export const packChairs = ({ shelf, who, matter, side, sideFrom, guess, guessFrom, sure, heard, locked, missed, unsaid, back, backFrom, nod, ask, askFrom, quiet, done, ideas }: ChairsRound) =>
  JSON.stringify({ shelf, who, matter, side: clip(side), sideFrom, guess: clip(guess), guessFrom, sure, locked, unsaid,
    // Short names for what was heard, because every missed part repeats one.
    heard: heard.map((entry, index) => ({ ...entry, id: `h${index}` })), missed: missed.flatMap((key) => { const index = heard.findIndex((entry) => key.startsWith(`${entry.id}:`)); return index < 0 ? [] : [`h${index}${key.slice(heard[index].id.length)}`]; }), back: clip(back), backFrom, nod, ask: clip(ask), askFrom, quiet, done,
    ideas: ideas && Object.fromEntries(Object.entries(ideas).flatMap(([name, idea]) => idea ? [[name, { text: clip(idea.text), from: idea.from }]] : [])) });
export function readChairs(value: string | null): ChairsRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as ChairsRound;
    return round && [round.who, round.matter, round.side, round.guess, round.back, round.ask].every((text) => typeof text === 'string')
      && (round.sure === null || SURE.includes(round.sure)) && Array.isArray(round.done) && Array.isArray(round.missed)
      && Array.isArray(round.heard) && round.heard.every((entry) => !!entry && typeof entry.id === 'string' && typeof entry.text === 'string') ? round : null;
  } catch { return null; }
}

/* ---------- Coming back ---------- */
export const LEFT_IT = 'Left unasked';
export const HEARD_BACK = 'Heard back';
export const REWORDED = KEPT_AGAIN;
const CLOSED = [LEFT_IT, HEARD_BACK, REWORDED];
const isKeptRound = (finding: RoomFinding) => finding.game === CHAIRS_GAME && !finding.answers && finding.prompt.startsWith('With: ');
export const chairsAnswers = (findings: readonly RoomFinding[], kept: RoomFinding) => answersFor(findings, kept, CHAIRS_GAME);
/** Questions kept and not yet answered. */
export const waitingChairs = (findings: readonly RoomFinding[]) => findings.filter((finding) => isKeptRound(finding) && finding.kind === 'question'
  && !chairsAnswers(findings, finding).some((answer) => CLOSED.some((word) => answer.text.startsWith(word))));
export const waitingChairsFor = (findings: readonly RoomFinding[], source: CollectionReference) => waitingChairs(findings).filter((finding) => sameSource(finding, source));
export const askByLine = (day: string, page = false) => `I’ll ${page ? 'look' : 'ask'} by ${day}.`;
export const chairsDue = (kept: RoomFinding) => kept.text.match(/[\s\S]*I’ll (?:ask|look) by (.+)\.$/)?.[1];
/** The newest date given: the one on the round, or a later one set while waiting. */
export const chairsDueNow = (findings: readonly RoomFinding[], kept: RoomFinding) => [...chairsAnswers(findings, kept)].sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || '')).map(chairsDue).find(Boolean) ?? chairsDue(kept);

/** The kept round with what they have said since put in the chair. Words that do not fit push out the oldest. */
export function hearBack(kept: RoomFinding, entry: Heard): ChairsRound | null {
  const was = readChairs(kept.round ?? null);
  if (!was) return null;
  const answered = { ...was, answers: kept.id, reply: entry.id, ask: '', askFrom: undefined, quiet: undefined, ideas: was.ideas && { guess: was.ideas.guess }, done: was.done.filter((step) => step !== 'ask') };
  // Saying the same thing again is still an answer.
  const again = was.heard.find((other) => same(other.text) === same(clip(entry.text, HEARD_TEXT_LIMIT)));
  if (again) answered.reply = again.id;
  // Three fit in the chair. The one that makes room can be put back.
  const pushed = again ? [] : was.heard.slice(0, -(HEARD_LIMIT - 1));
  return settle(hear({ ...answered, out: pushed, started: new Date().toISOString(), heard: again ? was.heard : was.heard.slice(-(HEARD_LIMIT - 1)) }, { ...entry, asked: was.ask.trim() || undefined }), 'hear');
}

/** What was guessed and what was missed the last few times with this person, newest first. Shown side by side and never summed up. */
export interface PastMiss { id: string; date?: string; matter: string; missed: string[] }
export function pastMisses(findings: readonly RoomFinding[], round: Pick<ChairsRound, 'who' | 'shelf' | 'started'>): PastMiss[] {
  return findings.flatMap((finding): PastMiss[] => {
    const was = isKeptRound(finding) ? readChairs(finding.round ?? null) : null;
    if (!was || (round.started && (finding.dateCreated || '') >= round.started) || same(was.who) !== same(round.who) || Boolean(was.shelf) !== Boolean(round.shelf)) return [];
    const missed = missedParts(was).map((part) => bareLine(part.text));
    return missed.length ? [{ id: finding.id, date: finding.dateCreated, matter: bareLine(was.matter), missed }] : [];
  }).slice(0, 4);
}

/** A note for the Inquiry the round was about. It shows in the Inquiry's history. */
export const inquiryNote = (question: Question, round: ChairsRound, text: string, id: string, date: string): Partial<Question> =>
  ({ investigationNotes: [{ id, title: `Two chairs: ${round.who.trim()}`, text, origin: 'user', date }, ...(question.investigationNotes ?? []).filter((note) => note.id !== id)] });

/* ---------- Ask Noesis on the board ---------- */
export type ChairsAsk = 'strongest' | 'compare' | 'question' | 'ask';
export const CHAIRS_ASKS: Record<ChairsAsk, { label: string; action: ContextualAiAction }> = {
  strongest: { label: 'Give the other side its strongest case', action: 'chairs_strongest_case' },
  compare: { label: 'Compare my guess with what they actually said', action: 'chairs_compare_guess' },
  question: { label: 'Draft a question I could ask', action: 'chairs_draft_question' },
  ask: { label: 'Ask my own question', action: 'chairs_own_question' },
};
export function chairsAskWaits(ask: ChairsAsk, round: ChairsRound, stuck: boolean): string | null {
  if (!round.side.trim()) return 'Say your side first.';
  if (ask === 'question' && round.shelf) return `${round.who.trim()} is made up, so there’s nobody to ask.`;
  if (ask === 'compare') return !round.heard.length ? 'This needs their own words first.' : !has(round, 'compare') ? 'Find what you missed yourself first.' : null;
  if (stuck || ask === 'ask') return null;
  return !round.guess.trim() || !has(round, 'guess') ? 'Make your own guess first.' : null;
}
export const chairsMemory = (round: ChairsRound): string[] => [
  `The other person: ${round.who.trim()}`, `What it is about: ${round.matter.trim()}`, `The user's side: ${round.side.trim()}`,
  ...(round.guess.trim() ? [`The user's guess at the other person's reason (a guess, not their words): ${round.guess.trim()}`] : ['The user has not made their own guess yet.']),
  ...(round.heard.length ? round.heard.map((entry) => `${entry.exact ? 'What the other person said, word for word' : 'What the other person said, as the user remembers it'}: ${entry.text}`) : ['The user has not heard from the other person.']),
  ...missedParts(round).map((part) => `The user says their guess missed: ${part.text}`),
  ...(round.unsaid ? ['The user says the other person did not give their reason.'] : []),
  ...(round.back.trim() ? [`The user's retelling: ${round.back.trim()}`] : []),
  ...(round.ask.trim() ? [`The question the user means to ask: ${round.ask.trim()}`] : []),
];
export function chairsEnvelope(ask: ChairsAsk, round: ChairsRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = CHAIRS_ASKS[ask];
  return {
    ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'chairs-round',
    itemMemory: chairsMemory(round),
    linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined,
    reasoningDepth: depth,
  };
}
export const readChairsReplies = (ask: ChairsAsk, content: string, records: readonly RoundRecord[]): BoardReply[] => readBoardReplies(ask === 'compare' ? 2 : 1, content, records);
