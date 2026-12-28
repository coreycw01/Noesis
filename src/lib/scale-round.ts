import { CONTEXTUAL_AI_POLICIES, type AiContextEnvelope, type ContextualAiAction } from './contextual-ai';
import { answersFor, clip, readBoardReplies, ROUND_TEXT_LIMIT, same, whose, type BoardReply, type PieceOrigin, type RoundRecord } from './instrument-round';
import type { CollectionReference } from './product-records';
import type { PieceRole } from './record-pieces';
import { KEPT_AGAIN, ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_ROUND_LIMIT, type RoomFinding } from './room-findings';
import { SCALE_SHELF, type ScaleShelfRound } from './scale-shelf';
import { dayFrom, dayWords, isDay } from './sieve-round';
import type { Question } from './types';

/**
 * The Scale. Put what you have on one side, and what an option would take on the
 * other. Then build another option that works, choose, and write the bill.
 *
 * The balance only ever compares like with like: hours against hours, money
 * against money. It says whether an option fits. It never says which option is
 * worth more, because dinner with a friend and a finished backlog share no unit.
 */
export const SCALE_GAME = 'The scale';
export const SCALE_LINE_LIMIT = 900;
export const USE_LIMIT = 8;
/** As much as the boxes hold, so nothing typed is cut. */
export const USE_TEXT_LIMIT = ROUND_TEXT_LIMIT;
export const OPTION_LIMIT = 5;
export const COST_LIMIT = 6;
export const AMOUNT_LIMIT = 1_000_000;

/** Something the hours or the money could go to. The size is the person's own guess. */
export interface ScaleUse { id: string; text: string; from: PieceOrigin; role?: PieceRole; size: number | null; /** Its size from before “I can only pick one”, so it can come back. */ split?: number | null }
/** `of` is how big the whole thing was thought to be when this was put on. */
export interface ScalePart { use: string; size: number; of?: number; split?: number }
/** Off the shelf, with the options that needed it, so both can come back. */
export interface ScaleOut extends ScaleUse { options?: ScaleOption[] }
/** One way of spending it. `keeps` is the person's answer: does this respect the limit? */
export interface ScaleOption { id: string; parts: ScalePart[]; keeps: boolean | null; /** Why it was changed or has to be asked again, in words. */ why?: string }
/** Something given up, or someone who pays for it. */
export interface ScaleCost { id: string; text: string; from: PieceOrigin }
/** An item it is about. A Commitment has no reference a finding can hold, so the round carries it. */
export interface ScaleSource { type: string; id: string; title: string }
/** What was chosen the last time this was weighed. */
export interface ScaleWas { on: string; chose: string; protects: string; gives: string; pays: string; reopen: string; mattered?: string; match?: Match }

export type ScaleStep = 'have' | 'others' | 'must' | 'build' | 'pick' | 'bill' | 'keep' | 'after';
type Settled = 'have' | 'others' | 'must' | 'build' | 'pick' | 'bill';
export type CostList = 'gives' | 'pays';
export type BillLine = 'protects' | CostList | 'reopen';

export interface ScaleRound {
  use: 'own' | 'shelf';
  source?: ScaleSource;
  shelf?: string;
  /** As typed, so half a number is never thrown away. */
  amount: string; unit: string;
  /** It can't be split: one thing or another. */
  one?: boolean;
  uses: ScaleUse[];
  /** Taken off the shelf, kept so they can go back. */
  out?: ScaleOut[];
  options: ScaleOption[];
  /** What is on the pan now. */
  draft: ScalePart[]; draftKeeps: boolean | null;
  must: string; mustFrom?: PieceOrigin; noMust?: boolean;
  /** The person looked and found no other option. */
  only?: boolean;
  pick?: string;
  protects: string;
  gives: ScaleCost[]; pays: ScaleCost[];
  /** Removed from the bill, kept so they can go back. */
  struck?: (ScaleCost & { list: CostList })[];
  nobody?: boolean; nothing?: boolean;
  reopen: string; by: string;
  was?: ScaleWas; after?: string;
  /** Which line of the bill is open. */
  line?: BillLine;
  /** What there was in all when the sizes were last set. */
  total?: number;
  /** The sizes are set aside, because only one thing can be picked. */
  asOne?: boolean;
  /** The person asked for this to be shown on the Work it is about. */
  show?: boolean;
  done: Settled[];
  started: string;
  edit?: { from: string; text: string };
  /** The Inquiry has been given this choice. */
  wrote?: boolean;
  saved?: boolean;
}

export const PLAN = 'o1';
export const emptyScale = (patch: Partial<ScaleRound> = {}): ScaleRound => ({ use: 'own', amount: '', unit: 'hours', uses: [{ id: 'u1', text: '', from: 'you', size: null }], options: [{ id: PLAN, parts: [], keeps: null }], draft: [], draftKeeps: null, must: '', protects: '', gives: [], pays: [], reopen: '', by: '', done: [], started: new Date().toISOString(), ...patch });
export const scaleShelfRound = (round: Pick<ScaleRound, 'shelf'>) => SCALE_SHELF.find((entry) => entry.id === round.shelf);
export const nextScaleShelf = (played: readonly string[]) => SCALE_SHELF.find((entry) => !played.includes(entry.id)) ?? SCALE_SHELF[played.length % SCALE_SHELF.length];
export const shelfScale = (shelf: ScaleShelfRound): ScaleRound => emptyScale({ use: 'shelf', shelf: shelf.id, amount: String(shelf.amount), unit: shelf.unit, one: shelf.one, must: shelf.must,
  uses: shelf.uses.map((use) => ({ id: use.id, text: use.text, from: 'example', size: use.sizes[0] })), options: [{ id: PLAN, parts: shelf.plan.map(([use, size]) => ({ use, size })), keeps: null }],
  draft: shelf.plan.map(([use, size]) => ({ use, size })) });
export const planUse = (round: ScaleRound) => round.uses[0];

/* ---------- Amounts ---------- */
const tidy = (value: number) => Math.round(value * 100) / 100;
/** A number however it was typed: 1.5, 1,5 or 1,200. */
export function amountOf(text: string): number | null {
  const plain = text.trim().replace(/[\s$£€¥₹]/g, '');
  const value = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(plain) ? Number(plain.replace(/,/g, '')) : /^\d*[.,]?\d+$|^\d+[.,]$/.test(plain) ? Number(plain.replace(',', '.')) : NaN;
  return Number.isFinite(value) && tidy(value) > 0 && value <= AMOUNT_LIMIT ? tidy(value) : null;
}
export const have = (round: Pick<ScaleRound, 'amount' | 'one'>) => round.one ? 1 : amountOf(round.amount) ?? 0;
const FRACTIONS: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
export function amountWords(value: number, { unit, one }: Pick<ScaleRound, 'unit' | 'one'>): string {
  const whole = Math.floor(value), part = FRACTIONS[String(tidy(value - whole))], sign = /^[$£€¥₹]$/.test(unit.trim());
  if (one) return value === 1 ? 'one choice' : `${value} choices`;
  if (sign) return `${unit.trim()}${value.toLocaleString(undefined, Number.isInteger(value) ? {} : { minimumFractionDigits: 2 })}`;
  const number = part ? `${whole ? whole.toLocaleString() : ''}${part}` : value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const name = unit.trim(), single = value <= 1 && value > 0 ? name.replace(/^(hour|minute|day|week|month|year|evening|page|dollar|euro|pound|helper|square metre|weekend|morning)s$/i, '$1') : name;
  return `${number} ${single}`.trim();
}
const NICE = [.25, .5, 1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000];
/** How much one press adds or takes away. It goes by the thing's own size, so a small one can still be shrunk. */
export const pressSize = (size: number) => NICE.find((step) => size / step <= 12) ?? 100_000;
/** How many brass weights stand for what you have. They always add up exactly. */
export function weightCount(amount: number): number {
  const step = NICE.find((size) => { const count = Math.round(amount / size); return count >= 1 && count <= 10 && Math.abs(count * size - amount) < .001; });
  return step ? Math.round(amount / step) : 1;
}

/* ---------- Moves ---------- */
const has = (round: ScaleRound, step: Settled) => round.done.includes(step);
export const totalOf = (parts: readonly ScalePart[]) => tidy(parts.reduce((sum, part) => sum + part.size, 0));
const mustSet = (round: ScaleRound) => round.use === 'shelf' || (!round.noMust && Boolean(round.must.trim()));
/** Whether an option keeps to the limit. In a made-up round it is checked. Otherwise the person says. */
export function keepsTo(round: ScaleRound, option: Pick<ScaleOption, 'parts' | 'keeps'>): boolean | null {
  const shelf = scaleShelfRound(round);
  if (shelf) return (shelf.needs ?? []).every(([use, least]) => (option.parts.find((part) => part.use === use)?.size ?? 0) >= least) && !option.parts.some((part) => shelf.bars?.includes(part.use));
  return mustSet(round) ? option.keeps : true;
}
export const fitsIn = (round: ScaleRound, parts: readonly ScalePart[]) => parts.length > 0 && totalOf(parts) <= have(round);
export const workable = (round: ScaleRound, option: Pick<ScaleOption, 'parts' | 'keeps'>) => fitsIn(round, option.parts) && keepsTo(round, option) === true;
export const workableOptions = (round: ScaleRound) => round.options.filter((option) => workable(round, option));
export const haveReady = (round: ScaleRound) => Boolean((round.one || (amountOf(round.amount) && round.unit.trim())) && planUse(round)?.text.trim());
export const othersReady = (round: ScaleRound) => round.uses.length > 1 && round.uses.every((use) => use.size !== null && use.size > 0);
export const mustReady = (round: ScaleRound) => round.noMust || (Boolean(round.must.trim()) && planOption(round)?.keeps !== null);
export const planOption = (round: ScaleRound) => round.options.find((option) => option.id === PLAN)!;
/** On to choosing, once there is a second thing to choose, or the person has looked and found none. */
export const buildReady = (round: ScaleRound) => { const works = workableOptions(round); return works.length > 0 && (works.some((option) => option.id !== PLAN) || Boolean(round.only)); };
export const billReady = (round: ScaleRound) => Boolean(round.protects.trim() && (round.gives.length || round.nothing) && (round.pays.length || round.nobody) && (round.reopen.trim() || isDay(round.by)));

export function scaleStep(round: ScaleRound): ScaleStep {
  if (round.use === 'shelf') return !has(round, 'build') || !workableOptions(round).some((option) => option.id !== PLAN) ? 'build' : !chosen(round) ? 'pick' : !has(round, 'bill') ? 'bill' : 'after';
  if (!has(round, 'have') || !haveReady(round)) return 'have';
  if (!has(round, 'others') || !othersReady(round)) return 'others';
  if (!has(round, 'must') || !mustReady(round)) return 'must';
  if (!has(round, 'build') || !buildReady(round)) return 'build';
  if (!chosen(round)) return 'pick';
  return has(round, 'bill') && billReady(round) ? 'keep' : 'bill';
}
export const settle = (round: ScaleRound, step: Settled): ScaleRound => ({ ...round, done: [...round.done.filter((entry) => entry !== step), step] });
const ORDER: Settled[] = ['have', 'others', 'must', 'build', 'pick', 'bill'];
/** Going back to a move undoes the ones after it. What was written stays. */
export const backTo = (round: ScaleRound, step: Settled): ScaleRound => ({ ...round, done: round.done.filter((entry) => ORDER.indexOf(entry) < ORDER.indexOf(step)), ...(ORDER.indexOf(step) <= ORDER.indexOf('pick') && { pick: undefined }) });
/** Every option built so far, with the ones waiting beside something taken off the shelf. */
const eachOption = (round: ScaleRound, now: (option: ScaleOption) => ScaleOption): Pick<ScaleRound, 'options' | 'out'> => ({ options: round.options.map(now), out: round.out?.map((use) => use.options ? { ...use, options: use.options.map(now) } : use) });
/** The plan in new words. Whether it keeps to the limit has to be asked again. */
export const setPlan = (round: ScaleRound, text: string, from: PieceOrigin, role?: PieceRole): ScaleRound => same(text) === same(planUse(round).text) ? { ...round, uses: round.uses.map((use, index) => index ? use : { ...use, text, from, role }) }
  : askAgain({ ...round, uses: round.uses.map((use, index) => index ? use : { ...use, text, from, role }) }, planUse(round).id, 'You reworded the plan.');
/**
 * The first plan takes everything, until the person gives it a size of its own.
 * Going back and forth never changes a size that was set. When only one thing
 * can be picked, the sizes are put away, and they come back with the split.
 */
export function settleHave(round: ScaleRound): ScaleRound {
  const total = have(round), first = planUse(round).id, one = Boolean(round.one), was = Boolean(round.asOne);
  const part = (entry: ScalePart): ScalePart => one === was ? entry : one ? { use: entry.use, size: 1, of: 1, split: entry.size } : { use: entry.use, size: entry.split ?? 0, of: entry.split ? round.uses.find((use) => use.id === entry.use)?.split ?? undefined : 0 };
  const swap = <T extends ScaleUse>(use: T): T => one === was ? use : one ? { ...use, size: 1, split: use.size } : { ...use, size: use.split ?? null, split: undefined };
  const uses = round.uses.map((use): ScaleUse => {
    const back = swap(use);
    return use.id !== first ? back : { ...back, text: back.text.trim(), size: one ? 1 : back.size === null || back.size === round.total ? total : back.size };
  });
  const size = uses[0].size!;
  return settle({ ...round, only: undefined, asOne: one || undefined, total: one ? round.total : total, uses, draft: round.draft.map(part),
    ...eachOption({ ...round, out: round.out?.map(swap) }, (option) => option.id === PLAN ? planAt(option, first, size) : { ...option, parts: option.parts.map(part) }) }, 'have');
}
/** The plan at a new size may not keep to the limit any more, so that is asked again. */
const planAt = (option: ScaleOption, use: string, size: number): ScaleOption => ({ ...option, parts: [{ use, size, of: size }], keeps: option.parts[0]?.size === size ? option.keeps : null });
/** An option that uses this has changed, so its old answer about the limit no longer counts. */
const askAgain = (round: ScaleRound, id: string, why?: string): ScaleRound => {
  const touches = (parts: readonly ScalePart[]) => parts.some((part) => part.use === id);
  return { ...round, draftKeeps: touches(round.draft) ? null : round.draftKeeps, ...eachOption(round, (option) => touches(option.parts) ? { ...option, keeps: null, ...(why && option.id !== PLAN && { why }) } : option) };
};
/**
 * The shelf is done. Anything built from a size that has since changed is sized
 * again. What was put on whole stays whole. What was cut down stays cut, unless
 * the whole thing is now smaller. Each one says so, and is asked about again.
 */
const freshen = (round: ScaleRound): ScaleRound => {
  let now = round;
  const sizeNow = (part: ScalePart) => round.uses.find((use) => use.id === part.use)?.size;
  const stale = (part: ScalePart) => { const size = sizeNow(part); return Boolean(size) && part.of !== undefined && part.of !== size; };
  const fresh = (part: ScalePart): ScalePart => { const size = sizeNow(part)!; return !stale(part) ? part : { ...part, of: size, size: part.size >= part.of! ? size : Math.min(part.size, size) }; };
  const parts = [...round.options.filter((option) => option.id !== PLAN), ...(round.out ?? []).flatMap((use) => use.options ?? [])].flatMap((option) => option.parts).concat(round.draft);
  for (const use of round.uses) if (parts.some((part) => part.use === use.id && stale(part))) now = askAgain(now, use.id, `“${clip(use.text, 60)}” now takes ${amountWords(use.size!, round)}, so this was sized again.`);
  const sized = { ...now, draft: now.draft.map(fresh), ...eachOption(now, (option) => ({ ...option, parts: option.parts.map(fresh) })) };
  // Two options can come out the same. One of them is enough.
  return { ...sized, options: sized.options.filter((option, index) => sized.options.findIndex((entry) => key(entry.parts) === key(option.parts)) === index) };
};
export const settleOthers = (round: ScaleRound): ScaleRound => settle(freshen(round), 'others');

const nextId = (letter: string, list: readonly { id: string }[]) => `${letter}${Math.max(0, ...list.map((entry) => Number(entry.id.slice(1)) || 0)) + 1}`;
/** The same words written out again are still the idea they came from. */
const trueFrom = (round: ScaleRound, text: string, from: PieceOrigin): PieceOrigin => from === 'you' && [...round.uses, ...round.out ?? [], ...round.gives, ...round.pays, ...round.struck ?? []].some((entry) => entry.from === 'noesis' && same(entry.text) === same(text)) ? 'noesis' : from;
export function addUse(round: ScaleRound, entry: { text: string; from: PieceOrigin; role?: PieceRole }): ScaleRound {
  const text = clip(entry.text, USE_TEXT_LIMIT);
  if (!text || round.uses.length >= USE_LIMIT || round.uses.some((use) => same(use.text) === same(text))) return round;
  const back = round.out?.find((use) => same(use.text) === same(text));
  if (back) return putUseBack(round, back.id);
  return { ...round, uses: [...round.uses, { id: nextId('u', [...round.uses, ...round.out ?? []]), text, from: trueFrom(round, text, entry.from), role: entry.role, size: round.one ? 1 : null }] };
}
/** What something takes. Options built with it are sized again once the shelf is done. */
export const sizeUse = (round: ScaleRound, id: string, size: number | null): ScaleRound => {
  const now = size === null ? null : tidy(Math.max(0, Math.min(AMOUNT_LIMIT, size))) || null;
  return { ...round, uses: round.uses.map((use) => use.id === id ? { ...use, size: now } : use), options: round.options.map((option) => option.id === PLAN && id === round.uses[0].id && now ? planAt(option, id, now) : option) };
};
/** New words are a new thing, so any option that uses it is asked about the limit again. */
export const rewordUse = (round: ScaleRound, id: string, text: string): ScaleRound => {
  const now = clip(text, USE_TEXT_LIMIT), was = round.uses.find((use) => use.id === id);
  if (!now || !was || round.uses.some((use) => use.id !== id && same(use.text) === same(now))) return round;
  const next = { ...round, uses: round.uses.map((use) => use.id === id ? { ...use, text: now, from: use.from === 'you' ? 'you' as const : whose({ text: use.text, from: use.from }, now) } : use) };
  return same(was.text) === same(now) ? next : askAgain(next, id, `You reworded “${clip(was.text, 60)}”.`);
};
export const needs = (round: ScaleRound, id: string) => round.options.filter((option) => option.id !== PLAN && option.parts.some((part) => part.use === id));
export const dropUse = (round: ScaleRound, id: string): ScaleRound => {
  const use = round.uses.find((entry) => entry.id === id), options = needs(round, id);
  return !use || id === round.uses[0].id ? round : { ...round, uses: round.uses.filter((entry) => entry !== use), out: [...round.out ?? [], { ...use, ...(options.length && { options }) }].slice(-12),
    draft: round.draft.filter((part) => part.use !== id), draftKeeps: round.draft.some((part) => part.use === id) ? null : round.draftKeeps, options: round.options.filter((option) => !options.includes(option)) };
};
/** Back on the shelf, with every option that went with it. One that still misses something else waits with that. */
export const putUseBack = (round: ScaleRound, id: string): ScaleRound => {
  const back = round.out?.find((entry) => entry.id === id);
  if (!back || round.uses.length >= USE_LIMIT) return round;
  const { options = [], ...use } = back, uses = [...round.uses, use], here = new Set(uses.map((entry) => entry.id)), missing = (option: ScaleOption) => option.parts.find((part) => !here.has(part.use))?.use;
  return freshen({ ...round, uses, options: [...round.options, ...options.filter((option) => !missing(option))],
    out: round.out!.filter((entry) => entry !== back).map((entry) => { const waits = options.filter((option) => missing(option) === entry.id); return waits.length ? { ...entry, options: [...entry.options ?? [], ...waits] } : entry; }) });
};
const onPan = (round: ScaleRound, draft: ScalePart[]): ScaleRound => ({ ...round, draft, draftKeeps: null });
export function putOn(round: ScaleRound, id: string): ScaleRound {
  const use = round.uses.find((entry) => entry.id === id);
  return !use?.size || round.draft.some((part) => part.use === id) ? round : onPan(round, [...round.draft, { use: id, size: use.size, of: use.size }]);
}
export const takeOff = (round: ScaleRound, id: string): ScaleRound => onPan(round, round.draft.filter((part) => part.use !== id));
/** Bigger or smaller on the pan. A made-up one only comes in the sizes it comes in. */
export function resize(round: ScaleRound, id: string, way: 1 | -1): ScaleRound {
  const part = round.draft.find((entry) => entry.use === id), sizes = scaleShelfRound(round)?.uses.find((use) => use.id === id)?.sizes;
  if (!part || round.one) return round;
  const press = pressSize(part.size), size = sizes ? sizes[sizes.indexOf(part.size) + way] : tidy(part.size + way * press);
  return size ? sizePart(round, id, size) : round;
}
/** A size typed on the pan. */
export const sizePart = (round: ScaleRound, id: string, size: number): ScaleRound => size > 0 && size <= AMOUNT_LIMIT ? onPan(round, round.draft.map((part) => part.use === id ? { ...part, size } : part)) : round;
const key = (parts: readonly ScalePart[]) => parts.map((part) => `${part.use}:${part.size}`).sort().join('|');
export const alreadyBuilt = (round: ScaleRound) => round.options.find((option) => key(option.parts) === key(round.draft));
/** Puts what is on the pan beside the other options, and empties the pan. */
export function keepOption(round: ScaleRound): ScaleRound {
  if (!workable(round, { parts: round.draft, keeps: round.draftKeeps }) || alreadyBuilt(round) || round.options.length >= OPTION_LIMIT) return round;
  return { ...round, only: undefined, options: [...round.options, { id: nextId('o', [...round.options, ...(round.out ?? []).flatMap((use) => use.options ?? [])]), parts: round.draft, keeps: round.draftKeeps }], draft: [], draftKeeps: null };
}
export const dropOption = (round: ScaleRound, id: string): ScaleRound => {
  const option = round.options.find((entry) => entry.id === id);
  // Its parts go back on the pan, so nothing is lost.
  return !option || id === PLAN ? round : { ...round, options: round.options.filter((entry) => entry.id !== id), draft: option.parts, draftKeeps: option.keeps, pick: round.pick === id ? undefined : round.pick };
};
/** New words for the limit mean every option has to be asked again. */
export const setMust = (round: ScaleRound, must: string, from: PieceOrigin = 'you'): ScaleRound => ({ ...round, must, mustFrom: round.mustFrom && from === 'you' && must.trim() ? whose({ text: round.must, from: round.mustFrom }, must) : from, noMust: undefined, draftKeeps: null, ...eachOption(round, (option) => ({ ...option, keeps: null })) });
export const answerKeeps = (round: ScaleRound, id: string, keeps: boolean): ScaleRound => ({ ...round, options: round.options.map((option) => option.id === id ? { ...option, keeps, why: undefined } : option) });
export const chosen = (round: ScaleRound) => round.options.find((option) => option.id === round.pick && workable(round, option));

export const nameOf = (round: Pick<ScaleRound, 'uses' | 'out'>, id: string) => [...round.uses, ...round.out ?? []].find((use) => use.id === id)?.text ?? 'Something';
/** What an option leaves on the shelf: whole things, and the part that was cut from others. */
export function leaves(round: ScaleRound, option: Pick<ScaleOption, 'parts'>): { use: ScaleUse; less?: number }[] {
  const shelf = scaleShelfRound(round);
  return round.uses.flatMap((use): { use: ScaleUse; less?: number }[] => {
    const part = option.parts.find((entry) => entry.use === use.id);
    if (!part) return [{ use }];
    const planned = round.options.find((entry) => entry.id === PLAN)?.parts.find((entry) => entry.use === use.id)?.size;
    const less = tidy(Math.max(planned ?? 0, shelf ? 0 : use.size ?? 0) - part.size);
    return less > 0 ? [{ use, less }] : [];
  });
}
export const leftWords = (round: ScaleRound, { use, less }: ReturnType<typeof leaves>[number]) => less ? `${use.text} (${amountWords(less, round)} of it)` : use.text;
/** An option named by what it brings in, and what it does to the plan. */
export function optionName(round: ScaleRound, option: Pick<ScaleOption, 'parts'>): string {
  const plan = planOption(round).parts, planned = plan[0]?.use, its = scaleShelfRound(round) ? 'the first plan' : 'your plan';
  const names = option.parts.filter((part) => !plan.some((entry) => entry.use === part.use)).sort((a, b) => b.size - a.size).map((part) => clip(nameOf(round, part.use), 44));
  const same = option.parts.filter((part) => plan.some((entry) => entry.use === part.use)), whole = same.length === plan.length && same.every((part) => part.size >= plan.find((entry) => entry.use === part.use)!.size);
  if (!names.length) return planned ? whole ? `All of ${its}` : `A smaller version of ${its}` : 'Something else';
  const list = names.length < 3 ? names.join(' and ') : `${names[0]}, ${names[1]} and ${names.length - 2} more`;
  return !same.length ? list : `${list}, with ${whole ? 'all' : 'less'} of ${its}`;
}
/** The chosen things, with credit where the idea came from Noesis. */
export const choiceWords = (round: ScaleRound, option: Pick<ScaleOption, 'parts'>) => option.parts.map((part) => `${partWords(round, part)}${credit(round.uses.find((use) => use.id === part.use)?.from ?? 'you')}`).join(' + ');
export const partWords = (round: ScaleRound, part: ScalePart) => round.one ? nameOf(round, part.use) : `${nameOf(round, part.use)} (${amountWords(part.size, round)})`;
export const optionWords = (round: ScaleRound, option: Pick<ScaleOption, 'parts'>) => option.parts.map((part) => partWords(round, part)).join(' + ');

/** What the balance shows. It compares one amount with another of the same kind, and nothing else. */
export function balanceSays(round: ScaleRound, parts: readonly ScalePart[]): { way: 'empty' | 'over' | 'level' | 'under'; words: string } {
  const all = have(round), total = totalOf(parts), gap = tidy(total - all);
  if (!parts.length) return { way: 'empty', words: 'Nothing on this side yet.' };
  if (round.one) return gap > 0 ? { way: 'over', words: `That’s ${total} things, and you can only pick one.` } : { way: 'level', words: 'One choice, and it’s spent.' };
  if (gap > 0) return { way: 'over', words: `${amountWords(gap, round)} more than you have. Take something off, or shrink it.` };
  return gap < 0 ? { way: 'under', words: `It fits, with ${amountWords(-gap, round)} to spare.` } : { way: 'level', words: `Level. That takes all ${amountWords(all, round)}.` };
}

export function addCost(round: ScaleRound, list: CostList, entry: { text: string; from: PieceOrigin }): ScaleRound {
  const text = clip(entry.text, USE_TEXT_LIMIT + 40);
  if (!text || round[list].length >= COST_LIMIT || round[list].some((cost) => same(cost.text) === same(text))) return round;
  return { ...round, [list]: [...round[list], { id: nextId('c', [...round.gives, ...round.pays, ...round.struck ?? []]), text, from: trueFrom(round, text, entry.from) }], ...(list === 'gives' ? { nothing: undefined } : { nobody: undefined }), struck: round.struck?.filter((cost) => cost.list !== list || same(cost.text) !== same(text)) };
}
export const strikeCost = (round: ScaleRound, list: CostList, id: string): ScaleRound => ({ ...round, [list]: round[list].filter((cost) => cost.id !== id), struck: [...round.struck ?? [], ...round[list].filter((cost) => cost.id === id).map((cost) => ({ ...cost, list }))].slice(-12) });
export const putCostBack = (round: ScaleRound, id: string): ScaleRound => { const cost = round.struck?.find((entry) => entry.id === id); return cost ? addCost(round, cost.list, cost) : round; };
/* The bill is read one line at a time. A line already written prints above or below the open one. */
export const billLines = (round: ScaleRound): BillLine[] => round.use === 'shelf' ? ['gives', 'pays'] : ['protects', 'gives', 'pays', 'reopen'];
export function lineDone(round: ScaleRound, line: BillLine): boolean {
  if (line === 'protects') return Boolean(round.protects.trim());
  if (line === 'gives') return Boolean(round.gives.length || round.nothing);
  if (line === 'pays') return Boolean(round.pays.length || round.nobody);
  return isDay(round.by) ? round.by > dayFrom(0) : Boolean(round.reopen.trim());
}
export const openLine = (round: ScaleRound): BillLine | undefined => round.line ?? billLines(round).find((line) => !lineDone(round, line));
/** The next line still to write, looking past the open one first. None means the bill is whole. */
export const nextLine = (round: ScaleRound): BillLine | undefined => { const lines = billLines(round), at = lines.indexOf(openLine(round)!); return [...lines.slice(at + 1), ...lines.slice(0, Math.max(at, 0))].find((line) => !lineDone(round, line)); };
/** Choosing a different option starts the "giving up" part of the bill again, because it was about the other one. */
export const pickOption = (round: ScaleRound, id: string): ScaleRound => settle({ ...round, pick: id, line: undefined, ...(round.pick !== undefined && round.pick !== id && { gives: [], nothing: undefined }) }, 'pick');

/* ---------- Made-up rounds ---------- */
/** Every way that fits, found by trying them all. */
export function waysThatFit(shelf: ScaleShelfRound): ScalePart[][] {
  const round = shelfScale(shelf);
  return shelf.uses.reduce<ScalePart[][]>((ways, use) => ways.flatMap((way) => [way, ...use.sizes.map((size) => [...way, { use: use.id, size }])]), [[]]).filter((parts) => workable(round, { parts, keeps: null }));
}
/** The ones with no room left for anything else. */
export function fullWays(shelf: ScaleShelfRound): ScalePart[][] {
  const all = waysThatFit(shelf), size = (parts: ScalePart[], use: string) => parts.find((part) => part.use === use)?.size ?? 0;
  return all.filter((way) => !all.some((other) => other !== way && shelf.uses.every((use) => size(other, use.id) >= size(way, use.id))));
}
export const isBuilt = (round: ScaleRound, parts: readonly ScalePart[]) => round.options.some((option) => key(option.parts) === key(parts));

/* ---------- What is kept ---------- */
const bare = (text: string) => text.trim().replace(/[.\s]+$/, '');
/** “If the client calls” reads as “reopen it if: the client calls”. */
export const whenWords = (text: string) => bare(text).replace(/^(only )?(if|when)\s+/i, '');
const low = (text: string) => /^[A-Z][a-z’']* /.test(text) && !/^I[ ’']/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
const credit = (from: PieceOrigin) => from === 'noesis' ? ' (Noesis’s idea)' : '';
const costWords = (list: readonly ScaleCost[], cut = (text: string) => text) => list.map((cost) => `${cut(bare(cost.text))}${credit(cost.from)}`).join('; ');
function lineAt(round: ScaleRound, scale: number): string {
  const cut = (text: string, limit: number) => clip(bare(text), Math.max(12, Math.floor(limit * scale))), pick = chosen(round), shelf = scaleShelfRound(round);
  if (!pick) return '';
  const parts = pick.parts.map((part) => { const use = round.uses.find((entry) => entry.id === part.use); return `${cut(nameOf(round, part.use), 240 / pick.parts.length)}${round.one ? '' : ` (${amountWords(part.size, round)})`}${credit(use?.from ?? 'you')}`; }).join(' + ');
  const gives = round.gives.length ? costWords(round.gives, (text) => cut(text, 200 / round.gives.length)) : 'nothing I’d miss';
  if (shelf) return [`A made-up round, ${low(shelf.name)}. I chose: ${parts}.`, `Giving up: ${gives}.`, round.pays.length ? `Someone else who pays: ${costWords(round.pays, (text) => cut(text, 160 / round.pays.length))}.` : ''].filter(Boolean).join(' ');
  return [`${round.one ? 'I could only pick one' : `I had ${amountWords(have(round), round)}`}, and I chose: ${parts}.`, mustSet(round) ? `The limit: ${cut(round.must, 160)}.` : '', `I’m protecting: ${cut(round.protects, 160)}.`, `I’m giving up: ${gives}.`,
    round.pays.length ? `Someone else who pays: ${costWords(round.pays, (text) => cut(text, 160 / round.pays.length))}.` : '', round.reopen.trim() ? `I’d reopen it if: ${cut(whenWords(round.reopen), 200)}.` : '', isDay(round.by) ? `I’ll look back on ${dayWords(round.by)}.` : ''].filter(Boolean).join(' ');
}
export function scaleLine(round: ScaleRound): string {
  const full = lineAt(round, 1);
  return full.length <= SCALE_LINE_LIMIT ? full : [.8, .6, .45, .3].map((scale) => lineAt(round, scale)).find((line) => line.length <= SCALE_LINE_LIMIT) ?? clip(full, SCALE_LINE_LIMIT);
}
/** Whether an idea from Noesis is part of what will be kept. */
export const usesNoesis = (round: ScaleRound) => [...round.gives, ...round.pays].some((cost) => cost.from === 'noesis') || Boolean(chosen(round)?.parts.some((part) => round.uses.find((use) => use.id === part.use)?.from === 'noesis'));
export const scaleContext = (round: ScaleRound) => clip(round.use === 'shelf' ? `${scaleShelfRound(round)?.name}. What else could I do, and what would I give up?` : `What else could I do instead of this, and what would I give up? ${bare(planUse(round).text)}.`, ROOM_FINDING_PROMPT_LIMIT);
/** The item a finding can point at. A Commitment stays inside the round. */
export const scaleSource = (round: Pick<ScaleRound, 'source'>): CollectionReference | undefined => round.source && ['position', 'inquiry', 'concept', 'practice', 'work', 'source'].includes(round.source.type) ? { type: round.source.type as 'work', id: round.source.id } : undefined;

const packAt = ({ use, source, shelf, amount, unit, one, uses, options, draft, draftKeeps, must, mustFrom, noMust, only, pick, protects, gives, pays, nobody, nothing, reopen, by, was, show, done, started }: ScaleRound, scale: number) => {
  const cut = (text: string, limit: number) => clip(text, Math.floor(limit * scale)), costs = (list: ScaleCost[]) => list.map((cost) => ({ ...cost, text: cut(cost.text, USE_TEXT_LIMIT + 40) }));
  return JSON.stringify({ use, source: source && { ...source, title: cut(source.title, 200) }, shelf, amount, unit, one, uses: uses.map(({ id, text, from, role, size }) => ({ id, text: cut(text, USE_TEXT_LIMIT), from, role, size })), options: options.map(({ id, parts, keeps }) => ({ id, parts: parts.map(({ use: part, size }) => ({ use: part, size })), keeps })), draft: draft.map(({ use: part, size }) => ({ use: part, size })), draftKeeps, must: cut(must, 280), mustFrom, noMust, only, pick, protects: cut(protects, 280), gives: costs(gives), pays: costs(pays), nobody, nothing, reopen: cut(reopen, 280), by,
    was: was && { ...was, chose: cut(was.chose, 240), protects: cut(was.protects, 200), gives: cut(was.gives, 200), pays: cut(was.pays, 200), reopen: cut(was.reopen, 160), mattered: was.mattered && cut(was.mattered, 200) }, show, done, started });
};
/** Kept whole when it fits. Quotation marks take more room once packed, so a very full round is shortened evenly. */
export const packScale = (round: ScaleRound): string => [1, .8, .6, .4].map((scale) => packAt(round, scale)).find((packed) => packed.length <= ROOM_FINDING_ROUND_LIMIT) ?? packAt(round, .2);
const partsRight = (value: unknown): value is ScalePart[] => Array.isArray(value) && value.every((part) => !!part && typeof part.use === 'string' && Number.isFinite(part.size));
const costsRight = (value: unknown) => Array.isArray(value) && value.every((cost) => !!cost && typeof cost.text === 'string' && typeof cost.id === 'string');
export function readScale(value: string | null | undefined): ScaleRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as ScaleRound;
    return round && ['own', 'shelf'].includes(round.use) && [round.amount, round.unit, round.must, round.protects, round.reopen, round.by, round.started].every((text) => typeof text === 'string')
      && Array.isArray(round.uses) && round.uses.length > 0 && round.uses.every((use) => !!use && typeof use.id === 'string' && typeof use.text === 'string' && (use.size === null || Number.isFinite(use.size)))
      && Array.isArray(round.options) && round.options.some((option) => option?.id === PLAN) && round.options.every((option) => !!option && partsRight(option.parts)) && partsRight(round.draft)
      && costsRight(round.gives) && costsRight(round.pays) && Array.isArray(round.done) && (round.use !== 'shelf' || Boolean(scaleShelfRound(round))) ? round : null;
  } catch { return null; }
}

/* ---------- Looking back ---------- */
/** Was the thing they protected the thing that mattered? The person says. Nothing here compares the words. */
export type Match = 'same' | 'other' | 'unclear';
export const MATCH: Record<Match, string> = { same: 'Yes, the same thing', other: 'No, something else', unclear: 'I can’t tell yet' };
const MATCH_WORDS: Record<Match, string> = { same: 'What I protected was what mattered', other: 'Something else mattered more', unclear: 'I can’t tell yet if that’s what mattered' };
const SET_ASIDE = 'Set aside unanswered.';
interface Verdict { match?: Match; mattered?: string; by?: string }
const verdict = (finding: RoomFinding): Verdict => { try { const value = JSON.parse(finding.round || '') as Verdict; return value && typeof value === 'object' ? { ...(value.match && value.match in MATCH && { match: value.match }), ...(typeof value.mattered === 'string' && { mattered: value.mattered }), ...(isDay(value.by) && { by: value.by }) } : {}; } catch { return {}; } };
export const scaleAnswers = (findings: readonly RoomFinding[], kept: RoomFinding) => answersFor(findings, kept, SCALE_GAME).filter((entry) => entry.answers === kept.id).sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || ''));
export const isChoice = (finding: RoomFinding) => finding.game === SCALE_GAME && !finding.answers && readScale(finding.round)?.use === 'own';
/** The latest look back counts, so a mistake can be put right. */
export const lookedBack = (findings: readonly RoomFinding[], kept: RoomFinding): { match: Match; mattered: string; on?: string } | undefined => {
  const entry = scaleAnswers(findings, kept).find((answer) => verdict(answer).match);
  return entry && { match: verdict(entry).match!, mattered: verdict(entry).mattered ?? '', on: entry.dateCreated };
};
export const weighedAgain = (findings: readonly RoomFinding[], kept: RoomFinding) => scaleAnswers(findings, kept).some((entry) => entry.text.startsWith(KEPT_AGAIN));
/** Set aside, unless it has been picked up again since. */
export const setAside = (findings: readonly RoomFinding[], kept: RoomFinding): boolean => scaleAnswers(findings, kept).find((entry) => entry.text === SET_ASIDE || verdict(entry).by || verdict(entry).match)?.text === SET_ASIDE;
/** The newest day given. “I can’t tell yet” uses the old day up, so without a new one there is none. */
export const lookDay = (findings: readonly RoomFinding[], kept: RoomFinding) => scaleAnswers(findings, kept).map(verdict).map(({ by, match }) => by ?? (match === 'unclear' ? '' : undefined)).find((day) => day !== undefined) ?? readScale(kept.round)?.by ?? '';
/** Settled for good: looked back on with a clear answer. “I can’t tell yet” goes on waiting. */
export const settled = (findings: readonly RoomFinding[], kept: RoomFinding) => { const back = lookedBack(findings, kept); return Boolean(back) && back!.match !== 'unclear'; };
export const waitingScale = (findings: readonly RoomFinding[]) => findings.filter((finding) => isChoice(finding) && !settled(findings, finding) && !weighedAgain(findings, finding) && !setAside(findings, finding))
  .sort((a, b) => (lookDay(findings, a) || '9999').localeCompare(lookDay(findings, b) || '9999'));
/** Whether the person asked for a choice to be shown on its Work. The latest answer counts. */
const showing = (finding: RoomFinding): boolean | undefined => { try { const value = JSON.parse(finding.round || '') as { show?: unknown } | null; return typeof value?.show === 'boolean' ? value.show : undefined; } catch { return undefined; } };
export const shownOnWork = (findings: readonly RoomFinding[], kept: RoomFinding): boolean => scaleAnswers(findings, kept).map(showing).find((show) => show !== undefined) ?? showing(kept) ?? false;
export const aboutItem = (finding: RoomFinding, item: Pick<ScaleSource, 'type' | 'id'>) => { const source = readScale(finding.round)?.source; return source?.type === item.type && source.id === item.id; };
/** The newest choice about one item, still open or not. */
export const latestChoice = (findings: readonly RoomFinding[], item: Pick<ScaleSource, 'type' | 'id'>) => findings.filter((finding) => isChoice(finding) && aboutItem(finding, item) && !weighedAgain(findings, finding) && !setAside(findings, finding))
  .sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || ''))[0];
const about = { kind: 'answer' as const, prompt: 'About a choice I made on the scale.', game: SCALE_GAME };
export const lookDraft = (kept: RoomFinding, mattered: string, match: Match, by = '') => {
  const round = readScale(kept.round)!, again = match === 'unclear' && isDay(by) ? by : undefined;
  return { ...about, text: `Looked back. What mattered most: ${clip(bare(mattered), 400)}. I’d protected: ${clip(bare(round.protects), 280)}. ${MATCH_WORDS[match]}.${again ? ` I’ll look again on ${dayWords(again)}.` : ''}`, source: kept.source, answers: kept.id, round: JSON.stringify({ match, mattered: clip(mattered, 400), by: again }) };
};
export const laterDraft = (kept: RoomFinding, by: string) => ({ ...about, text: `Not yet. I’ll look back on ${dayWords(by)}.`, source: kept.source, answers: kept.id, round: JSON.stringify({ by }) });
export const asideDraft = (kept: RoomFinding) => ({ ...about, text: SET_ASIDE, source: kept.source, answers: kept.id });
export const showDraft = (kept: RoomFinding, show: boolean) => ({ ...about, text: show ? 'Shown on its Work.' : 'No longer shown on its Work.', source: kept.source, answers: kept.id, round: JSON.stringify({ show }) });
export const againDraft = (kept: Pick<RoomFinding, 'id' | 'source'>) => ({ ...about, text: `${KEPT_AGAIN}.`, source: kept.source, answers: kept.id });

export const wasOf = (kept: RoomFinding, findings: readonly RoomFinding[]): ScaleWas | undefined => {
  const round = readScale(kept.round), pick = round && chosen(round), back = lookedBack(findings, kept);
  return round && pick ? { on: kept.dateCreated || '', chose: choiceWords(round, pick), protects: round.protects, gives: costWords(round.gives), pays: costWords(round.pays), reopen: round.reopen, mattered: back?.mattered, match: back?.match } : undefined;
};
/**
 * The same choice, weighed as things stand now. The shelf and the options come
 * back. The limit has to be asked again, and the bill starts empty, because the
 * options can look the same while what they cost has changed.
 */
export function weighAgain(kept: RoomFinding, findings: readonly RoomFinding[]): ScaleRound | null {
  const round = readScale(kept.round), was = wasOf(kept, findings);
  return round && was ? { ...round, was, after: kept.id, total: round.one ? undefined : have(round), asOne: round.one, show: undefined, options: round.options.map((option) => ({ ...option, keeps: null, parts: option.parts.map((part) => ({ ...part, of: round.uses.find((use) => use.id === part.use)?.size ?? part.size })) })), draft: [], draftKeeps: null, only: undefined, pick: undefined, protects: '', gives: [], pays: [], nobody: undefined, nothing: undefined, struck: undefined, out: undefined, reopen: '', by: '', line: undefined, done: ['have'], edit: undefined, saved: undefined, wrote: undefined, started: new Date().toISOString() } : null;
}
/** Every choice looked back on. It counts them, and that's all it does. */
export function ledger(findings: readonly RoomFinding[]) {
  const rows = findings.filter(isChoice).flatMap((kept) => { const back = lookedBack(findings, kept); return back ? [{ kept, round: readScale(kept.round)!, ...back }] : []; });
  return { rows, same: rows.filter((row) => row.match === 'same').length, other: rows.filter((row) => row.match === 'other').length, unclear: rows.filter((row) => row.match === 'unclear').length };
}
export function ledgerSays(findings: readonly RoomFinding[]): string {
  const { rows, same: hits, other, unclear } = ledger(findings);
  if (rows.length === 1) return 'One choice looked back on. It’s one case, so it can’t show a habit.';
  const tail = unclear ? ` You couldn’t tell in ${unclear}.` : '';
  return `You’ve looked back on ${rows.length} choices. What you protected was what mattered in ${hits}, and something else mattered more in ${other}.${tail} It’s a count of what you said, so read the ones that surprised you.`;
}

export const inquiryChoice = (question: Question, text: string, id: string, date: string): Partial<Question> =>
  ({ investigationNotes: [{ id, title: 'A choice from the scale', text, origin: 'user', date }, ...(question.investigationNotes ?? []).filter((note) => note.id !== id)] });

/* ---------- Ask Noesis on the board ---------- */
export type ScaleAsk = 'another' | 'displaces' | 'costs' | 'ask';
export const SCALE_ASKS: Record<ScaleAsk, { label: string; action: ContextualAiAction }> = {
  another: { label: 'Give me another workable option', action: 'scale_another_option' },
  displaces: { label: 'Show what this choice displaces', action: 'scale_what_it_displaces' },
  costs: { label: 'Whose costs am I missing?', action: 'scale_whose_costs' },
  ask: { label: 'Ask my own question', action: 'scale_own_question' },
};
export function scaleAskWaits(ask: ScaleAsk, round: ScaleRound, stuck: boolean): string | null {
  if (round.use === 'own' && !haveReady(round)) return 'Say what you have and what you plan first.';
  if (ask === 'ask') return null;
  if (ask === 'another') return stuck || (round.use === 'shelf' ? round.options.length > 1 : round.uses.length > 1) ? null : round.use === 'shelf' ? 'Build one of your own first.' : 'Put one idea of your own on the shelf first.';
  if (!chosen(round)) return 'Choose an option first.';
  if (ask === 'displaces') return stuck || round.gives.length || round.nothing ? null : 'Say what you’d give up first.';
  return stuck || round.pays.length || round.nobody ? null : 'Name who you can think of first.';
}
export function scaleMemory(round: ScaleRound): string[] {
  const shelf = scaleShelfRound(round), pick = chosen(round), own = (list: ScaleCost[]) => list.map((cost) => cost.text).join('; ');
  return [...(shelf ? [`A made-up practice round: ${shelf.setup}`] : []), ...(round.source ? [`This is about something the user saved: ${round.source.title}`] : []),
    round.one ? 'The user can only pick one thing. It cannot be split.' : `What the user has to spend: ${amountWords(have(round), round)}`,
    `What they first planned: ${shelf ? optionWords(round, planOption(round)) : planUse(round).text.trim()}`,
    ...round.uses.slice(shelf ? 0 : 1).map((use) => `On the shelf, something it could go to${use.size && !round.one ? ` (${shelf ? `can take ${shelf.uses.find((entry) => entry.id === use.id)!.sizes.map((size) => amountWords(size, round)).join(' or ')}` : `the user thinks it takes ${amountWords(use.size, round)}`})` : ''}: ${use.text}`),
    mustSet(round) ? `The limit it has to keep to: ${round.must.trim()}` : round.noMust ? 'The user says there is no limit.' : 'The user has not set a limit yet.',
    ...round.options.filter((option) => option.id !== PLAN || shelf || keepsTo(round, option) !== null).map((option) => `${option.id === PLAN ? 'The first plan' : 'An option the user built'}: ${optionWords(round, option)}${workable(round, option) ? '' : ' (does not fit)'}`),
    ...(pick ? [`The option the user chose: ${optionWords(round, pick)}`, `Left on the shelf by that choice: ${leaves(round, pick).map((entry) => leftWords(round, entry)).join('; ') || 'nothing'}`] : ['The user has not chosen yet.']),
    ...(round.protects.trim() ? [`What the user says they are protecting: ${round.protects.trim()}`] : []), ...(round.gives.length ? [`What the user says they give up: ${own(round.gives)}`] : []),
    round.pays.length ? `Who else the user says pays for it: ${own(round.pays)}` : round.nobody ? 'The user says nobody else pays for it.' : 'The user has not said who else pays for it.'];
}
export function scaleEnvelope(ask: ScaleAsk, round: ScaleRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = SCALE_ASKS[ask];
  return { ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'scale-round', itemMemory: scaleMemory(round),
    linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined, reasoningDepth: depth };
}
export const readScaleReplies = (ask: ScaleAsk, content: string, records: readonly RoundRecord[]): BoardReply[] => readBoardReplies(ask === 'displaces' || ask === 'costs' ? 2 : 1, content, records);
export { dayFrom, dayWords, isDay };
