import { BRIDGE_SHELF, FAMILIAR, PUSHES, type BridgeShelfRound, type FamiliarThing } from './bridge-shelf';
import { CONTEXTUAL_AI_POLICIES, type AiContextEnvelope, type ContextualAiAction } from './contextual-ai';
import { answersFor, clip, readBoardReplies, same, whose, type BoardReply, type PieceOrigin, type RoundRecord, type Supplied } from './instrument-round';
import type { CollectionReference } from './product-records';
import type { PieceRecord, PieceRole } from './record-pieces';
import { KEPT_AGAIN, ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_ROUND_LIMIT, type RoomFinding } from './room-findings';
import type { Draft, PhilosophicalLink, Question, WorkMark } from './types';

/**
 * The Bridge. Put something you understand on one bank and what you're stuck on
 * on the other, lay planks for what carries across, then send a case over each.
 *
 * Every plank crosses the gorge by itself, so one that breaks says nothing
 * about the rest. A plank can't be reworded once a case has been seen, only
 * joined by a narrower one. Holding for one case never counts as proof, and
 * not being able to tell never counts as holding.
 */
export const BRIDGE_GAME = 'The bridge';
export const BRIDGE_LINE_LIMIT = 900;
export const PLANK_LIMIT = 6;
export const CASE_LIMIT = 3;
export const FAMILIAR_LIMIT = 160;
const END_LIMIT = 80;

export type Call = 'holds' | 'if' | 'breaks' | 'unsure';
export const CALLS: Record<Call, string> = { holds: 'It holds', if: 'It holds if…', breaks: 'It breaks', unsure: 'I can’t tell' };
/** The same calls inside a sentence. */
export const CALLED: Record<Call, string> = { holds: 'it holds', if: 'it holds on a condition', breaks: 'it breaks', unsure: 'I can’t tell' };
export interface BridgeCase {
  id: string; text: string; from: PieceOrigin; role?: PieceRole;
  /** The saved item a case came out of. */
  label?: string;
  /** What is chosen but not yet said for sure, and what was settled on. */
  pick?: Call; call?: Call;
  /** The condition, what is different on this side, or what would help to tell. */
  note: string;
  /** What was written under the other calls, so changing one never moves its words to another. */
  aside?: Partial<Record<Call, string>>;
}
export interface Plank {
  id: string; text: string; from: PieceOrigin;
  /** The part on the side they know, and what it is on their own. */
  there: string; here: string;
  cases: BridgeCase[];
  /** The words of the broken plank this one was laid beside. */
  instead?: string;
  /** What was said of it on an earlier bridge, and the words it was said of. */
  before?: Call; said?: string;
  /** Which plank of a made-up round it is. */
  slot?: number;
}
export type BridgeUse = 'own' | 'shelf';
export type BridgeStep = 'bring' | 'lay' | 'test' | 'try' | 'keep';
type Settled = Exclude<BridgeStep, 'keep'>;
interface Side { familiar: string; familiarFrom?: PieceOrigin; works: string; /** How it works, as it came with an idea. Anything else in `works` is theirs. */ given?: string; thing?: string; concept?: string }
type Mine = Pick<BridgeRound, 'mine' | 'mineFrom' | 'passage'>;

export interface BridgeRound extends Side {
  use: BridgeUse;
  source?: { type: PieceRecord['type']; id: string; title: string };
  shelf?: string;
  /** What they're stuck on. */
  mine: string; mineFrom?: PieceOrigin;
  /** The words in a Work this sits beside. */
  passage?: string;
  planks: Plank[];
  /** The planks chosen from a made-up round, before they're laid. */
  chosen?: number[];
  /** They had no case to send, and went on. */
  skipped?: boolean;
  /** Planks taken up, and cases sent back, kept so they can return. */
  out?: Plank[];
  spare?: { plank: string; case: BridgeCase };
  /** The plank being tested. */
  at?: string;
  design: string;
  done: Settled[];
  idea?: Supplied;
  /** Their own words that something else took the place of, latest last. */
  swapped?: (Side & Pick<BridgeRound, 'idea'>)[];
  swappedMine?: Mine[];
  /** The kept bridge this one started from. */
  after?: string;
  /** The two sides as this one started, and the problem last time. */
  was?: { familiar: string; mine: string; problem: string };
  started: string;
  edit?: { from: string; text: string };
  /** What has been put on the saved item it came from. */
  wrote?: string[];
  saved?: boolean;
}

export const emptyBridge = (mine = ''): BridgeRound => ({ use: 'own', mine: clip(mine), familiar: '', works: '', planks: [], design: '', done: [], started: new Date().toISOString() });
export const shelfBridge = (shelf: BridgeShelfRound): BridgeRound => ({ ...emptyBridge(shelf.mine), use: 'shelf', shelf: shelf.id, familiar: shelf.familiar, works: shelf.works, done: ['bring'] });
export const OUR_PROBLEM = 'Our meetings stall even when everyone prepares.';
/** Our problem, their bridge. It stays made up unless they make the problem their own. */
export const practiceBridge = (): BridgeRound => ({ ...emptyBridge(OUR_PROBLEM), mineFrom: 'example' });
export const madeUp = (round: Pick<BridgeRound, 'use' | 'mineFrom'>) => round.use === 'shelf' || round.mineFrom === 'example';
export const bridgeShelfRound = (round: Pick<BridgeRound, 'shelf'>) => BRIDGE_SHELF.find((entry) => entry.id === round.shelf);
export const nextBridgeShelf = (played: readonly string[]) => BRIDGE_SHELF.find((entry) => !played.includes(entry.id)) ?? BRIDGE_SHELF[played.length % BRIDGE_SHELF.length];
export function bridgeFromRecord(record: Pick<PieceRecord, 'type' | 'id' | 'title'>, mine = '', passage?: string): BridgeRound {
  return { ...emptyBridge(mine), source: { type: record.type, id: record.id, title: record.title }, ...(mine.trim() && { mineFrom: 'record' as const }), ...(passage && { passage }) };
}
export const bridgeSource = (round: Pick<BridgeRound, 'source'>): CollectionReference | undefined => round.source && round.source.type !== 'annotation' ? { type: round.source.type, id: round.source.id } : undefined;

/* ---------- A comparison they are already making ---------- */
/** "My notes feel like a junk drawer" is already half a bridge. Only ever offered, never filled in. */
export function comparisonIn(text: string): string {
  for (const match of text.matchAll(/(\S+\s+)?\blike\s+((?:an?|the|my|our|being|having|trying|riding|driving|building|playing|walking|learning|doing)\s+[^.,;:!?()“”"—\n]+)/giu)) {
    if (/^(i|we|you|they|don['’]t|didn['’]t|would|['’]d|really|also|who|people|things|something|i['’]d|we['’]d|you['’]d|they['’]d)\s/i.test(match[1] ?? '')) continue;
    const found = match[2].replace(/\s+/g, ' ').replace(/\s+(?:and|but|because|when|so|where|which)\s.*$/i, '').trim();
    if (found.split(' ').length > 1) return clip(found, 80);
  }
  return '';
}
/** The paragraphs of a Work, short enough to pick from, in the order they were written. */
export function workPassages(work: Pick<Draft, 'body' | 'draftContent' | 'finalContent' | 'documentPages'>): string[] {
  const words = [work.body || work.draftContent || work.finalContent || '', ...(work.documentPages ?? []).map((page) => page.content ?? '')].join('\n')
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, '’').replace(/&amp;/g, '&');
  const lines = words.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter((line) => line.split(' ').length > 2)
    .flatMap((line) => line.length <= 280 ? [line] : line.split(/(?<=[.!?…]["”’)]?)\s+/).filter((part) => part.split(' ').length > 2));
  return [...new Map(lines.map((line) => [same(line), line])).values()].slice(0, 60);
}

/* ---------- The familiar side ---------- */
/** Three at a time, going round. */
export const familiarOffer = (turn: number): FamiliarThing[] => [0, 1, 2].map((step) => FAMILIAR[(turn * 3 + step) % FAMILIAR.length]);
const STACK = 4;
const sideOf = ({ familiar, familiarFrom, works, given, thing, concept, idea }: BridgeRound) => ({ familiar, familiarFrom, works, given, thing, concept, idea });
const ownWorks = (side: Side) => Boolean(side.works.trim()) && same(side.works) !== same(side.given ?? '');
const ownSide = (side: Side) => ownWorks(side) || (Boolean(side.familiar.trim()) && (side.familiarFrom ?? 'you') === 'you');
const sameSide = (a: Side, b: Side) => same(a.familiar) === same(b.familiar) && same(a.works) === same(b.works);
/** Sets their own words aside whenever something else is about to take their place. */
const setAside = (round: BridgeRound, now: Side, front = false) => {
  const rest = (round.swapped ?? []).filter((side) => !sameSide(side, round) && !sameSide(side, now));
  return ownSide(round) && !sameSide(round, now) ? (front ? [sideOf(round), ...rest] : [...rest, sideOf(round)]).slice(front ? 0 : -STACK) : rest;
};
/** Puts a comparison on the left bank. Their own words can be had back. */
export function takeFamiliar(round: BridgeRound, side: Side): BridgeRound {
  const now = { ...side, familiar: clip(side.familiar, FAMILIAR_LIMIT), works: clip(side.works) };
  return { ...round, thing: undefined, concept: undefined, ...now, given: now.works || undefined, idea: side.familiarFrom && side.familiarFrom !== 'you' ? { text: now.familiar, from: side.familiarFrom } : undefined, swapped: setAside(round, now) };
}
export const typeFamiliar = (round: BridgeRound, familiar: string): BridgeRound => {
  const from = whose(round.idea, familiar);
  // How it works goes with the idea it came with. What they wrote there stays.
  return { ...round, familiar, familiarFrom: from, ...(from === 'you' && { thing: undefined, concept: undefined, ...(!ownWorks(round) && { works: '', given: undefined }) }) };
};
/** Brings back what was set aside last. What is there now goes to the back of the line, so pressing on comes round again. */
export const putFamiliarBack = (round: BridgeRound): BridgeRound => {
  const back = round.swapped?.at(-1);
  return back ? { ...round, ...back, swapped: setAside({ ...round, swapped: round.swapped!.slice(0, -1) }, back, true) } : round;
};
const mineOf = ({ mine, mineFrom, passage }: BridgeRound): Mine => ({ mine, mineFrom, passage });
const keepMine = (round: BridgeRound, now: string, front = false) => {
  const rest = (round.swappedMine ?? []).filter((entry) => same(entry.mine) !== same(round.mine) && same(entry.mine) !== same(now));
  return round.mine.trim() && (round.mineFrom ?? 'you') === 'you' && same(round.mine) !== same(now) ? (front ? [mineOf(round), ...rest] : [...rest, mineOf(round)]).slice(front ? 0 : -STACK) : rest;
};
/** The same care for the right bank. */
export const takeMine = (round: BridgeRound, side: Mine): BridgeRound => ({ ...round, ...side, mine: clip(side.mine), swappedMine: keepMine(round, side.mine) });
export const typeMine = (round: BridgeRound, mine: string): BridgeRound => ({ ...round, mine, mineFrom: round.mineFrom === 'example' ? whose({ text: OUR_PROBLEM, from: 'example' }, mine) : 'you' });
export const putMineBack = (round: BridgeRound): BridgeRound => {
  const back = round.swappedMine?.at(-1);
  return back ? { ...round, ...back, swappedMine: keepMine({ ...round, swappedMine: round.swappedMine!.slice(0, -1) }, back.mine, true) } : round;
};
/** "a triage desk: the sickest go first" is a thing and how it works. */
export function splitAnalogy(text: string): { familiar: string; works: string } {
  const at = text.search(/:\s|\s[—–-]\s/);
  return at < 2 ? { familiar: clip(text.replace(/[.\s]+$/, ''), FAMILIAR_LIMIT), works: '' } : { familiar: clip(text.slice(0, at), FAMILIAR_LIMIT), works: clip(text.slice(at).replace(/^[\s:—–-]+/, '')) };
}

/* ---------- Moves ---------- */
const has = (round: BridgeRound, step: Settled) => round.done.includes(step);
const ORDER: Settled[] = ['bring', 'lay', 'test', 'try'];
export const bringReady = (round: BridgeRound) => Boolean(round.mine.trim() && round.familiar.trim());
const STRONGEST: Call[] = ['breaks', 'if', 'holds', 'unsure'];
/** Every case counts, not only the last: one break breaks it, and a condition found once still applies. */
export const callOf = (plank: Pick<Plank, 'cases'>): Call | undefined => STRONGEST.find((call) => plank.cases.some((entry) => entry.call === call));
/** What was written with the cases that decided it. */
export const notesOf = (plank: Pick<Plank, 'cases'>): string[] => { const call = callOf(plank); return [...new Map(plank.cases.filter((entry) => entry.call === call && entry.note.trim()).map((entry) => [same(entry.note), call === 'if' ? bare(entry.note).replace(/^if\s+/i, '') : bare(entry.note)])).values()]; };
/** What was said last time, only while the words and both sides are still the ones it was said of. */
export const beforeOf = (round: Pick<BridgeRound, 'was' | 'familiar' | 'mine'>, plank: Plank): Call | undefined =>
  plank.before && (plank.said === undefined || same(plank.said) === same(plank.text)) && (!round.was || (same(round.was.familiar) === same(round.familiar) && same(round.was.mine) === same(round.mine))) ? plank.before : undefined;
export const waitingCase = (plank: Pick<Plank, 'cases'>) => plank.cases.find((entry) => !entry.call);
export const tested = (round: Pick<BridgeRound, 'planks'>) => round.planks.filter((plank) => callOf(plank));
export const untested = (round: Pick<BridgeRound, 'planks'>) => round.planks.filter((plank) => !callOf(plank));
/** Once a case has been seen, the plank stays as it was said. */
export const fixed = (plank: Plank) => plank.cases.length > 0;
export function bridgeStep(round: BridgeRound): BridgeStep {
  if (!has(round, 'bring') || !bringReady(round)) return 'bring';
  if (!has(round, 'lay') || !round.planks.length) return 'lay';
  if (!has(round, 'test') || !(tested(round).length || round.skipped)) return 'test';
  if (round.use === 'own' && !has(round, 'try')) return 'try';
  return 'keep';
}
export const settle = (round: BridgeRound, step: Settled): BridgeRound => ({ ...round, done: [...round.done.filter((entry) => entry !== step), step] });
export const backTo = (round: BridgeRound, step: Settled): BridgeRound => ({ ...round, done: round.done.filter((entry) => ORDER.indexOf(entry) < ORDER.indexOf(step)) });

export function layPlank(round: BridgeRound, plank: Pick<Plank, 'id' | 'text' | 'from'> & Partial<Plank>): BridgeRound {
  const text = clip(plank.text);
  if (!text || round.planks.length >= PLANK_LIMIT || round.planks.some((entry) => same(entry.text) === same(text))) return round;
  return { ...round, planks: [...round.planks, { ...plank, there: clip(plank.there ?? '', END_LIMIT), here: clip(plank.here ?? '', END_LIMIT), cases: plank.cases ?? [], text }], out: round.out?.filter((entry) => same(entry.text) !== same(text)) };
}
const edited = (round: BridgeRound, id: string, make: (plank: Plank) => Plank): BridgeRound => ({ ...round, planks: round.planks.map((plank) => plank.id === id ? make(plank) : plank) });
export function rewordPlank(round: BridgeRound, id: string, text: string): BridgeRound {
  const now = clip(text), plank = round.planks.find((entry) => entry.id === id);
  if (!now || !plank || fixed(plank) || round.planks.some((entry) => entry.id !== id && same(entry.text) === same(now))) return round;
  return edited(round, id, (entry) => ({ ...entry, text: now, from: entry.from === 'you' ? 'you' : whose({ text: entry.text, from: entry.from }, now) }));
}
export const namePlank = (round: BridgeRound, id: string, end: 'there' | 'here', text: string): BridgeRound => edited(round, id, (plank) => fixed(plank) ? plank : { ...plank, [end]: text.slice(0, END_LIMIT) });
export function liftPlank(round: BridgeRound, id: string): BridgeRound {
  const plank = round.planks.find((entry) => entry.id === id);
  return !plank || fixed(plank) ? round : { ...round, planks: round.planks.filter((entry) => entry.id !== id), out: [...round.out ?? [], plank].slice(-4) };
}
export const putPlankBack = (round: BridgeRound, id: string): BridgeRound => { const plank = round.out?.find((entry) => entry.id === id); return plank ? layPlank(round, plank) : round; };

/** The plank under test: the one chosen, or the first still waiting. */
export const plankAt = (round: BridgeRound): Plank | undefined => round.planks.find((plank) => plank.id === round.at) ?? untested(round)[0] ?? round.planks[0];
export const nextPlank = (round: BridgeRound): Plank | undefined => untested(round).find((plank) => plank.id !== plankAt(round)?.id);
export function sendCase(round: BridgeRound, id: string, sent: Pick<BridgeCase, 'id' | 'text' | 'from'> & Partial<BridgeCase>): BridgeRound {
  const plank = round.planks.find((entry) => entry.id === id), text = clip(sent.text);
  if (!plank || !text || waitingCase(plank) || plank.cases.length >= CASE_LIMIT || plank.cases.some((entry) => same(entry.text) === same(text))) return round;
  return { ...edited(round, id, (entry) => ({ ...entry, cases: [...entry.cases, { ...sent, text, note: sent.note ?? '', call: undefined }] })), at: id, spare: undefined, skipped: undefined };
}
const onCase = (round: BridgeRound, id: string, make: (entry: BridgeCase) => BridgeCase): BridgeRound => edited(round, id, (plank) => ({ ...plank, cases: plank.cases.map((entry) => entry.call ? entry : make(entry)) }));
export const pickCall = (round: BridgeRound, id: string, pick: Call): BridgeRound => onCase(round, id, (entry) => entry.pick === pick ? entry : { ...entry, pick, note: entry.aside?.[pick] ?? '', aside: { ...entry.aside, ...(entry.pick && { [entry.pick]: entry.note }) } });
export const noteCase = (round: BridgeRound, id: string, note: string): BridgeRound => onCase(round, id, (entry) => ({ ...entry, note }));
/** A plank that holds under conditions needs its condition. */
export const callReady = (round: BridgeRound, plank: Plank) => { const entry = waitingCase(plank); return Boolean(entry?.pick && (entry.pick !== 'if' || entry.note.trim() || round.use === 'shelf')); };
export const makeCall = (round: BridgeRound, id: string): BridgeRound => { const plank = round.planks.find((entry) => entry.id === id); return plank && callReady(round, plank) ? { ...onCase(round, id, (entry) => ({ ...entry, call: entry.pick, note: entry.pick === 'holds' ? '' : clip(entry.note) })), at: id } : round; };
/** Takes back the last call, with what was written still there. */
export const rethink = (round: BridgeRound, id: string): BridgeRound => edited(round, id, (plank) => waitingCase(plank) ? plank : { ...plank, cases: plank.cases.map((entry, index) => index === plank.cases.length - 1 ? { ...entry, pick: entry.call, call: undefined } : entry) });
/** Sends an unjudged case back. It can be called up again until another is sent. */
export function returnCase(round: BridgeRound, id: string): BridgeRound {
  const plank = round.planks.find((entry) => entry.id === id), waiting = plank && waitingCase(plank);
  return !waiting ? round : { ...edited(round, id, (entry) => ({ ...entry, cases: entry.cases.filter((one) => one.id !== waiting.id) })), spare: { plank: id, case: waiting } };
}
export const recallCase = (round: BridgeRound): BridgeRound => round.spare ? sendCase(round, round.spare.plank, round.spare.case) : round;
/** Lays the made-up round's planks that were chosen, with the case each will carry. */
export function layShelf(round: BridgeRound, slots: readonly number[]): BridgeRound {
  const shelf = bridgeShelfRound(round);
  return !shelf || !slots.length ? round : settle({ ...round, chosen: undefined, planks: [...slots].sort().map((slot) => ({ id: `s${slot}`, text: shelf.planks[slot].text, there: shelf.planks[slot].there, here: shelf.planks[slot].here, from: 'example' as const, slot, cases: [{ id: `t${slot}`, text: shelf.planks[slot].test, from: 'example' as const, note: '' }] })), at: undefined }, 'lay');
}
/** A question to find a case with, never a case itself: from the thing when the Room knows it, or one that suits anything. */
export function pushFor(round: BridgeRound, turn: number): string {
  const known = FAMILIAR.find((entry) => entry.id === round.thing);
  const all = [...known?.pushes ?? [], ...PUSHES];
  return all[turn % all.length];
}

/* ---------- What is kept ---------- */
function bare(text: string) { return text.trim().replace(/[.\s]+$/, ''); }
const credit = (from: PieceOrigin | undefined) => from === 'noesis' ? ' (Noesis’s idea)' : '';
const theirs = (entry: BridgeCase) => entry.from === 'you' || entry.from === 'record';
const holding = (plank: Plank) => plank.cases.filter((entry) => entry.call === 'holds' || entry.call === 'if');
/** Held, but never on a case of their own. */
const borrowed = (round: Pick<BridgeRound, 'use'>, plank: Plank) => round.use === 'own' && holding(plank).length > 0 && !holding(plank).some(theirs);
const ends = (text: string) => /[.!?…]$/.test(text) ? text : `${text}.`;
/** What crosses and what doesn't, in the person's own words. Says how it was tested, and never that it was proved. */
export function accountOf(round: BridgeRound, scale = 1): string {
  const cut = (text: string, limit: number) => clip(bare(text), Math.max(24, Math.floor(limit * scale)));
  const room = 420 / Math.max(1, round.planks.length);
  const rows = (call: Call) => tested(round).filter((plank) => callOf(plank) === call);
  const said = (plank: Plank, call: Call) => {
    const words = `${cut(plank.text, room)}${credit(plank.from)}`, notes = notesOf(plank).map((note) => cut(note, room)), open = call !== 'unsure' && plank.cases.some((entry) => entry.call === 'unsure');
    return `${words}${!notes.length ? '' : call === 'if' ? `, ${notes.map((note) => `if ${note}`).join(' and ')}` : ` (${notes.join('; ')})`}${borrowed(round, plank) ? ' (tried only on a case from Noesis)' : ''}${open && call !== 'breaks' ? ' (there’s one case I can’t tell)' : ''}`;
  };
  const list = (call: Call) => rows(call).map((plank) => said(plank, call)).join('; ');
  const loose = untested(round);
  return [rows('holds').length && `Carries across so far: ${list('holds')}.`, rows('if').length && `Carries across with a condition: ${list('if')}.`, rows('breaks').length && `Stops here: ${list('breaks')}.`, rows('unsure').length && `Can’t tell yet: ${list('unsure')}.`,
    loose.length && `Not tested: ${loose.map((plank) => `${cut(plank.text, room)}${credit(plank.from)}`).join('; ')}.`].filter(Boolean).join(' ');
}
function lineAt(round: BridgeRound, scale: number): string {
  const cut = (text: string, limit: number) => clip(text, Math.floor(limit * scale));
  const shelf = bridgeShelfRound(round);
  if (round.use === 'shelf') return shelf ? `A made-up round, ${shelf.name.charAt(0).toLowerCase()}${shelf.name.slice(1)}. ${accountOf(round, scale)}` : '';
  return [`${madeUp(round) ? 'A made-up problem: ' : ''}“${bare(cut(round.mine, 220))}” is like ${bare(cut(round.familiar, 120))}${credit(round.familiarFrom)}.`, accountOf(round, scale), round.design.trim() && `I’ll try: ${ends(cut(round.design, 240))}`].filter(Boolean).join(' ');
}
export function bridgeLine(round: BridgeRound): string {
  return [1, .8, .6, .45, .3, .2].map((scale) => lineAt(round, scale)).find((line) => line.length <= BRIDGE_LINE_LIMIT) ?? clip(lineAt(round, .2), BRIDGE_LINE_LIMIT);
}
export const bridgeContext = (round: BridgeRound) => clip(madeUp(round) ? `${round.mine} A made-up round.` : `What can I borrow from ${bare(round.familiar)}, and where does it stop?`, ROOM_FINDING_PROMPT_LIMIT);
/** Where an idea stops holding is what the shelf calls a boundary. */
export const bridgeKind = 'boundary' as const;

const packAt = (round: BridgeRound, scale: number) => {
  const cut = (text: string, limit = 280) => clip(text, Math.floor(limit * scale));
  const { use, source, shelf, mine, mineFrom, familiar, familiarFrom, works, thing, concept, planks, design, done, after, started } = round;
  return JSON.stringify({ use, source: source && { ...source, title: cut(source.title, 120) }, shelf, mine: cut(mine), mineFrom, familiar: cut(familiar, FAMILIAR_LIMIT), familiarFrom, works: use === 'shelf' ? '' : cut(works, 160), thing, concept, design: cut(design), done, after, started,
    planks: planks.map((plank, index) => ({ id: `p${index}`, text: cut(plank.text), from: plank.from, there: cut(plank.there, END_LIMIT), here: cut(plank.here, END_LIMIT), before: beforeOf(round, plank), slot: plank.slot, instead: plank.instead && cut(plank.instead, 120),
      cases: plank.cases.filter((entry) => entry.call).map((entry, turn) => ({ id: `c${turn}`, text: cut(entry.text), from: entry.from, role: entry.role, label: entry.label && cut(entry.label, 60), call: entry.call, note: cut(entry.note) })) })) });
};
/** Kept whole when it fits, and shortened evenly when it doesn't. */
export const packBridge = (round: BridgeRound): string => [1, .8, .6, .45, .3, .2].map((scale) => packAt(round, scale)).find((packed) => packed.length <= ROOM_FINDING_ROUND_LIMIT) ?? packAt(round, .1);
const text = (value: unknown): value is string => typeof value === 'string';
export function readBridge(value: string | null | undefined): BridgeRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as BridgeRound;
    const isCall = (call: unknown) => call === undefined || (text(call) && call in CALLS);
    return round && ['own', 'shelf'].includes(round.use) && [round.mine, round.familiar, round.works, round.design, round.started].every(text) && Array.isArray(round.done) && Array.isArray(round.planks)
      && round.planks.every((plank) => !!plank && [plank.id, plank.text, plank.there, plank.here].every(text) && Array.isArray(plank.cases) && plank.cases.every((entry) => !!entry && [entry.id, entry.text, entry.note].every(text) && isCall(entry.call) && isCall(entry.pick)))
      && (round.use !== 'shelf' || Boolean(bridgeShelfRound(round))) ? round : null;
  } catch { return null; }
}

/** Anything the person has done that would be missed. */
export const worked = (round: BridgeRound) => !round.saved && (round.use === 'shelf' ? round.planks.length > 0 || Boolean(round.chosen?.length) : Boolean(round.familiar.trim() || round.planks.length || round.design.trim() || (round.mine.trim() && !['record', 'example'].includes(round.mineFrom ?? 'you'))));

/* ---------- Coming back to it ---------- */
export type Still = 'yes' | 'part' | 'no';
export const STILL: Record<Still, string> = { yes: 'It still helps', part: 'It helps with part of it', no: 'I need a different comparison' };
export const bridgeAnswers = (findings: readonly RoomFinding[], kept: RoomFinding) => answersFor(findings, kept, BRIDGE_GAME).filter((entry) => !entry.text.startsWith(KEPT_AGAIN)).sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || ''));
/** The person's own bridges, newest first. Made-up rounds are never among them. */
export const pastBridges = (findings: readonly RoomFinding[]) => findings.filter((finding) => { const round = finding.game === BRIDGE_GAME && !finding.answers ? readBridge(finding.round) : null; return Boolean(round && !madeUp(round)); })
  .sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || ''));
export const lookDraft = (kept: RoomFinding, still: Still, happened: string, now: string) => {
  const round = readBridge(kept.round)!;
  return { kind: 'answer' as const, text: [`Looked again at the bridge from ${bare(clip(round.familiar, 120))}. ${STILL[still]}.`, happened.trim() && `What happened when I tried it: ${ends(clip(happened, 360))}`, now.trim() && `What I’m stuck on now: ${ends(clip(now))}`].filter(Boolean).join(' '),
    prompt: clip(`About a bridge I built: ${bare(round.mine)}.`, ROOM_FINDING_PROMPT_LIMIT), game: BRIDGE_GAME, source: kept.source, answers: kept.id };
};
/**
 * A new problem over the same gorge. Planks come along untested, each still
 * saying what it did last time, because a new problem is a new test.
 */
export function crossAgain(kept: RoomFinding, now: string, keepComparison: boolean): BridgeRound | null {
  const was = readBridge(kept.round);
  if (!was) return null;
  const mine = clip(now) || was.mine, base = { ...emptyBridge(mine), source: was.source, mineFrom: now.trim() ? 'you' as const : was.mineFrom, after: kept.id };
  return !keepComparison ? base : { ...base, familiar: was.familiar, familiarFrom: was.familiarFrom, works: was.works, given: FAMILIAR.find((entry) => entry.id === was.thing)?.works, thing: was.thing, concept: was.concept, idea: was.familiarFrom === 'noesis' ? { text: was.familiar, from: 'noesis' } : undefined, done: ['bring'], was: { familiar: was.familiar, mine, problem: was.mine },
    // Only what was said that time. A plank left untested then has nothing to compare with.
    planks: was.planks.map((plank) => ({ ...plank, id: crypto.randomUUID(), cases: [], before: callOf(plank), said: plank.text })) };
}
export interface Change { text: string; was: Call; now: Call }
/** Planks tested both times, with both answers and no verdict on which was better. */
export const changes = (round: BridgeRound): Change[] => round.planks.flatMap((plank) => { const now = callOf(plank), was = beforeOf(round, plank); return was && now ? [{ text: plank.text, was, now }] : []; });
export const newProblem = (round: BridgeRound) => Boolean(round.was && same(round.was.problem) !== same(round.mine));

/* ---------- On the saved item ---------- */
const markId = (round: BridgeRound) => `bridge-${Date.parse(round.started).toString(36)}`;
/** A note beside the words in a Work. Marking a passage changes nothing in it. */
export const bridgeMark = (round: BridgeRound, passage: string, note: string, date: string): WorkMark => ({ id: markId(round), kind: 'revisit', text: passage.slice(0, 400), note, date });
export const withMark = (marks: readonly WorkMark[] | undefined, mark: WorkMark): WorkMark[] => [...(marks ?? []).filter((entry) => entry.id !== mark.id), mark];
export const standing = (round: BridgeRound) => round.planks.filter((plank) => ['holds', 'if'].includes(callOf(plank) ?? ''));
export type InquirySave = 'explanation' | 'idea';
/** Added beside what is there. The answers and notes already on the Inquiry are left alone. */
export function inquiryPatch(question: Question, round: BridgeRound, what: readonly string[], note: string, date: string): Partial<Question> {
  const id = markId(round), answers = question.candidateAnswers ?? [], notes = question.investigationNotes ?? [], held = standing(round), stops = round.planks.filter((plank) => callOf(plank) === 'breaks');
  // Only a case of their own can support an answer. Anything made up says it was.
  const own = held.flatMap((plank) => holding(plank).filter(theirs).map((entry) => bare(entry.text))), weak = held.filter((plank) => borrowed(round, plank));
  const statement = held.map((plank) => { const conditions = notesOf(plank); return `${bare(plank.text)}${conditions.length ? `, ${conditions.map((note) => `if ${note}`).join(' and ')}` : ''}${credit(plank.from)}.`; }).join(' ');
  const support = [`Borrowed from ${bare(round.familiar)}${credit(round.familiarFrom)}.`, own.length && `It held for: ${[...new Set(own)].join('; ')}.`, weak.length && `Tried only on a case from Noesis, which isn’t evidence: ${weak.map((plank) => bare(plank.text)).join('; ')}.`].filter(Boolean).join(' ');
  const objection = stops.length ? `The comparison stops at: ${stops.map((plank) => { const notes = notesOf(plank); return `${bare(plank.text)}${credit(plank.from)}${notes.length ? ` (${notes.join('; ')})` : ''}`; }).join('; ')}.` : '';
  return {
    ...(what.includes('explanation') && held.length && { candidateAnswers: [...answers.filter((entry) => entry.id !== id), { id, statement, support, ...(objection && { objection }) }] }),
    ...(what.includes('idea') && { investigationNotes: [{ id, title: `Bridge: ${bare(clip(round.familiar, 80))}`, text: note, origin: 'user' as const, date }, ...notes.filter((entry) => entry.id !== id)] }),
  };
}
/** The Concept on the other bank, only while the round really is about the two of them. */
export const comparedWith = (round: BridgeRound, from: { id: string; name: string; description?: string }): string | undefined => {
  const about = same(round.mine), opening = same(from.description?.trim() ? `${from.name}: ${from.description}` : from.name);
  return round.use === 'own' && round.source?.type === 'concept' && round.source.id === from.id && round.concept && round.concept !== from.id && about && (` ${about} `.includes(` ${same(from.name)} `) || about === same(clip(opening))) ? round.concept : undefined;
};
/** Two Concepts, joined by what they share and where they part. */
export const conceptLink = (round: BridgeRound, from: { id: string; name: string }, to: { id: string; name: string }): Partial<PhilosophicalLink> => ({
  fromType: 'concept', fromId: from.id, fromLabel: from.name, toType: 'concept', toId: to.id, toLabel: to.name, type: 'references', createdFrom: 'manual', acceptedByUser: true,
  note: clip(`${from.name} compared with ${to.name}. ${accountOf(round)}`, 1000),
});

/* ---------- Ask Noesis on the board ---------- */
export type BridgeAsk = 'analogy' | 'carry' | 'breaks' | 'ask';
export const BRIDGE_ASKS: Record<BridgeAsk, { label: string; action: ContextualAiAction }> = {
  analogy: { label: 'Suggest an analogy', action: 'bridge_suggest_analogy' },
  carry: { label: 'Show which parts carry across', action: 'bridge_parts_that_carry' },
  breaks: { label: 'Give me a case where it breaks', action: 'bridge_breaking_case' },
  ask: { label: 'Ask my own question', action: 'bridge_own_question' },
};
export function bridgeAskWaits(ask: BridgeAsk, round: BridgeRound, stuck: boolean): string | null {
  const step = bridgeStep(round), shelf = round.use === 'shelf';
  if (!round.mine.trim()) return 'Say what you’re stuck on first.';
  if (ask === 'ask') return null;
  if (ask === 'analogy') return shelf ? 'This round already has one.' : step !== 'bring' ? 'You’ve picked one. Go back to change it.' : stuck || round.familiar.trim() ? null : 'Try one of your own first.';
  if (!round.familiar.trim()) return 'Pick something to compare it with first.';
  if (ask === 'carry') return shelf ? tested(round).length ? null : 'Test a plank yourself first.' : step === 'bring' ? 'Put both sides down first.' : stuck || round.planks.length ? null : 'Lay a plank of your own first.';
  if (shelf) return 'Every plank here already has its case.';
  if (step !== 'test') return ['bring', 'lay'].includes(step) ? 'Lay your planks first.' : 'Go back to the planks for this.';
  const plank = plankAt(round);
  return !plank ? 'Lay a plank first.' : waitingCase(plank) ? 'There’s a case waiting. Judge that one first.' : plank.cases.length >= CASE_LIMIT ? 'This plank has had enough cases.' : null;
}
const CASE_FROM = (entry: BridgeCase) => entry.from === 'you' ? 'the user’s own' : entry.from === 'record' ? 'from the user’s saved notes' : entry.from === 'example' ? 'made up for practice' : /record|, from /i.test(entry.label ?? '') ? 'brought by Noesis from a saved item' : 'made up by Noesis, not something that happened';
export function bridgeMemory(round: BridgeRound): string[] {
  const at = bridgeStep(round) === 'test' ? plankAt(round) : undefined;
  return [...(madeUp(round) ? ['This is a made-up practice round. Nothing in it happened to the user.'] : []), `What the user is stuck on: ${round.mine.trim() || 'not said yet'}`,
    round.familiar.trim() ? `What they compare it with${round.familiarFrom === 'noesis' ? ', suggested by Noesis' : ''}: ${round.familiar.trim()}` : 'The user has not chosen a comparison yet.', ...(round.works.trim() ? [`How that works: ${round.works.trim()}`] : []),
    ...(round.planks.length ? round.planks.map((plank) => `A plank, meaning something ${plank.from === 'noesis' ? 'Noesis suggested' : 'the user thinks'} carries across${plank.id === at?.id ? ' (the one being tested now)' : ''}: ${plank.text}${plank.there && plank.here ? ` [${plank.there} is like ${plank.here}]` : ''}`) : ['The user has not laid a plank yet.']),
    ...round.planks.flatMap((plank) => plank.cases.map((entry) => `A case sent over “${clip(plank.text, 80)}” (${CASE_FROM(entry)}): ${entry.text}${entry.call ? ` The user says: ${CALLED[entry.call]}${entry.note.trim() ? `: ${bare(entry.note)}` : ''}.` : ' The user has not judged it yet.'}`)),
    ...(round.design.trim() ? [`What the user means to try: ${round.design.trim()}`] : [])];
}
export function bridgeEnvelope(ask: BridgeAsk, round: BridgeRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = BRIDGE_ASKS[ask];
  return { ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'bridge-round', itemMemory: bridgeMemory(round), linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined, reasoningDepth: depth };
}
export const readBridgeReplies = (ask: BridgeAsk, content: string, records: readonly RoundRecord[]): BoardReply[] => readBoardReplies(ask === 'analogy' ? 3 : ask === 'carry' ? 2 : 1, content, records);
