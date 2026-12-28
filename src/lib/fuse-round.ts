import { CONTEXTUAL_AI_POLICIES, type AiContextEnvelope, type ContextualAiAction } from './contextual-ai';
import { FUSE_SHELF, type FuseShelfFix, type FuseShelfRound, type FuseShelfSign } from './fuse-shelf';
import { answersFor, clip, readBoardReplies, same, whose, type BoardReply, type PieceOrigin, type RoundRecord, type Supplied } from './instrument-round';
import type { CollectionReference } from './product-records';
import type { PieceRecordType } from './record-pieces';
import { ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_ROUND_LIMIT, type RoomFinding } from './room-findings';
import { dayFrom, dayWords, isDay } from './sieve-round';

/**
 * The Fuse Box. Lay out a plan, say what each step needs first, blow one fuse
 * and see what really goes dark. Then give the snag a warning and a backup, and
 * run the plan again.
 *
 * One rule of light runs the whole game: a step is lit only when everything it
 * needs is lit. The backup is held to it too. If it needs something that is
 * out, or comes too late, it does nothing.
 */
export const FUSE_GAME = 'The fuse box';
export const FUSE_LINE_LIMIT = 900;
export const STEP_LIMIT = 7;
export const STEP_TEXT_LIMIT = 140;
export const PLAN_LIMIT = 120;
export const TIME_LIMIT = 40;

export interface PlanStep { id: string; text: string; from: PieceOrigin; needs: string[] }
export type FuseUse = 'plan' | 'shelf';
export type FuseStep = 'wire' | 'snag' | 'guess' | 'backup' | 'keep';
type Settled = Exclude<FuseStep, 'keep'>;
/** Whether the warning leaves room for the backup. */
export type InTime = 'yes' | 'no' | 'unsure';
export interface FuseSource { type: PieceRecordType | 'goal'; id: string; title: string }
/** A warning and what it sets off. In a made-up round the two are picked by number. */
export interface Backup {
  sign: string; signFrom?: PieceOrigin; time: string; then: string;
  inTime: InTime | null;
  /** Steps the backup stands in for, or null before it has been said. */
  covers: string[] | null;
  needs: string[];
  signPick?: number; fixPick?: number;
}

export interface FuseRound {
  use: FuseUse;
  /** Rounds on the same plan share this, so one look back answers them all. */
  board: string;
  source?: FuseSource;
  shelf?: string;
  plan: string;
  steps: PlanStep[];
  /** Steps taken out, with what needed them, so they can go back. `joined` holds the wires that closed the gap. */
  out?: { step: PlanStep; usedBy: string[]; joined?: [step: string, need: string][] }[];
  /** The step they marked as most likely to go. */
  weak: string;
  snag: string; snagFrom?: PieceOrigin;
  /** What they said would go dark, before the wires showed it. Null until they have said. */
  guess: string[];
  backup: Backup;
  /** Backups tried before this one. */
  tries: Backup[];
  /** The day to look back, or empty for never. */
  by: string;
  done: Settled[];
  /** Which question of the backup is open. */
  part?: BackupPart;
  ideas?: Partial<Record<Box, Supplied>>;
  swapped?: Partial<Record<Box, { text: string; from?: PieceOrigin; idea?: Supplied }[]>>;
  started: string;
  edit?: { from: string; text: string };
  saved?: boolean;
}

/** The boxes a saved line or an idea can be put into. */
export type Box = 'snag' | 'sign' | 'then';
export type BackupPart = 'look' | 'sign' | 'then' | 'covers' | 'needs';

export const emptyBackup = (): Backup => ({ sign: '', time: '', then: '', inTime: null, covers: null, needs: [] });
export const emptyFuse = (plan = ''): FuseRound => { const started = new Date().toISOString(); return { use: 'plan', board: `${started}-${Math.random().toString(36).slice(2, 7)}`, plan: clip(plan, PLAN_LIMIT), steps: [], weak: '', snag: '', guess: [], backup: emptyBackup(), tries: [], by: '', done: [], started }; };
export const shelfFuse = (shelf: FuseShelfRound): FuseRound => ({ ...emptyFuse(shelf.name), use: 'shelf', shelf: shelf.id, steps: shelf.steps.map((step) => ({ id: step.id, text: step.text, from: 'example', needs: [...step.needs] })), done: ['wire'] });
export const fuseShelfRound = (round: Pick<FuseRound, 'shelf'>) => FUSE_SHELF.find((entry) => entry.id === round.shelf);
export const nextFuseShelf = (played: readonly string[]) => FUSE_SHELF.find((entry) => !played.includes(entry.id)) ?? FUSE_SHELF[played.length % FUSE_SHELF.length];
export const fuseFromRecord = (source: FuseSource): FuseRound => ({ ...emptyFuse(source.title), source });
/** A Commitment has no place in a finding's own link, so the round carries it instead. */
export const fuseSource = (round: Pick<FuseRound, 'source'>): CollectionReference | undefined => round.source && round.source.type !== 'annotation' && round.source.type !== 'goal' ? { type: round.source.type, id: round.source.id } : undefined;
export const sourceKey = (round: Pick<FuseRound, 'source'> | null | undefined) => round?.source ? `${round.source.type}:${round.source.id}` : '';

/* ---------- The wiring ---------- */
/** Everything that would stop if this step did, not counting the step itself. */
export function downstream(steps: readonly PlanStep[], id: string): Set<string> {
  const out = new Set<string>(), queue = [id];
  while (queue.length) { const now = queue.pop()!; for (const step of steps) if (step.needs.includes(now) && !out.has(step.id) && step.id !== id) { out.add(step.id); queue.push(step.id); } }
  return out;
}
/** A step can't need itself, or anything that already waits on it. */
export const canNeed = (steps: readonly PlanStep[], id: string, need: string) => id !== need && steps.some((step) => step.id === need) && !downstream(steps, id).has(need);
/** Needs first, and otherwise in the order they were added. */
export function inOrder(steps: readonly PlanStep[]): PlanStep[] {
  const left = [...steps], out: PlanStep[] = [];
  while (left.length) {
    const at = left.findIndex((step) => step.needs.every((need) => !left.some((other) => other.id === need)));
    out.push(...left.splice(Math.max(0, at), 1));
  }
  return out;
}
export function addStep(round: FuseRound, step: Omit<PlanStep, 'needs'>): FuseRound {
  const text = clip(step.text, STEP_TEXT_LIMIT);
  if (!text || round.steps.length >= STEP_LIMIT || round.steps.some((entry) => same(entry.text) === same(text))) return round;
  return { ...round, steps: [...round.steps, { ...step, text, needs: [] }] };
}
export const wire = (round: FuseRound, id: string, need: string): FuseRound => {
  const step = round.steps.find((entry) => entry.id === id);
  if (!step) return round;
  const on = step.needs.includes(need);
  if (!on && !canNeed(round.steps, id, need)) return round;
  return { ...round, steps: round.steps.map((entry) => entry.id === id ? { ...entry, needs: on ? entry.needs.filter((other) => other !== need) : [...entry.needs, need] } : entry) };
};
export const rewordStep = (round: FuseRound, id: string, text: string): FuseRound => {
  const now = clip(text, STEP_TEXT_LIMIT);
  return !now || round.steps.some((step) => step.id !== id && same(step.text) === same(now)) ? round : { ...round, steps: round.steps.map((step) => step.id === id ? { ...step, text: now, from: step.from === 'you' ? 'you' : whose({ text: step.text, from: step.from }, now) } : step) };
};
export const dropStep = (round: FuseRound, id: string): FuseRound => {
  const step = round.steps.find((entry) => entry.id === id), out = round.out ?? [];
  // Wires to steps already taken out are remembered too, so they can go back in any order.
  return !step ? round : { ...round, weak: round.weak === id ? '' : round.weak, steps: round.steps.filter((entry) => entry.id !== id).map((entry) => ({ ...entry, needs: entry.needs.filter((need) => need !== id) })),
    out: [...out, { step: { ...step, needs: [...step.needs, ...out.filter((entry) => entry.usedBy.includes(id)).map((entry) => entry.step.id)] }, usedBy: [...round.steps, ...out.map((entry) => entry.step)].filter((entry) => entry.needs.includes(id)).map((entry) => entry.id) }] };
};
export const putStepBack = (round: FuseRound, id: string): FuseRound => {
  const was = round.out?.find((entry) => entry.step.id === id);
  if (!was || round.steps.length >= STEP_LIMIT || round.steps.some((step) => same(step.text) === same(was.step.text))) return round;
  const joined = (step: string, need: string) => was.joined?.some(([a, b]) => a === step && b === need);
  let now: FuseRound = { ...round, steps: [...round.steps.map((step) => ({ ...step, needs: step.needs.filter((need) => !joined(step.id, need)) })), { ...was.step, needs: [] }], out: round.out!.filter((entry) => entry.step.id !== id) };
  for (const need of was.step.needs) now = wire(now, id, need);
  for (const user of was.usedBy) now = wire(now, user, id);
  return now;
};
/** Steps that were taken out from between two others, where the two no longer meet. */
export function lostLinks(round: FuseRound): { step: PlanStep; ends: [step: string, need: string][] }[] {
  const out = round.out ?? [], on = (id: string) => round.steps.some((step) => step.id === id), seen = new Set<string>();
  // Through any other steps that were taken out as well, to the ones still on the board.
  const live = (ids: string[], way: 'needs' | 'usedBy', been: string[] = []): string[] => [...new Set(ids.flatMap((id) => { const gone = out.find((entry) => entry.step.id === id); return on(id) ? [id] : !gone || been.includes(id) ? [] : live(way === 'needs' ? gone.step.needs : gone.usedBy, way, [...been, id]); }))];
  return [...out].reverse().flatMap(({ step, usedBy }) => {
    const ends = live(usedBy, 'usedBy').flatMap((user) => live(step.needs, 'needs').filter((need) => canNeed(round.steps, user, need) && !downstream(round.steps, need).has(user) && !seen.has(`${user} ${need}`)).map((need): [string, string] => [user, need]));
    ends.forEach((pair) => seen.add(pair.join(' ')));
    return ends.length ? [{ step, ends }] : [];
  });
}
/** Wires the two ends straight to each other. */
export function joinEnds(round: FuseRound, id: string): FuseRound {
  const lost = lostLinks(round).find((entry) => entry.step.id === id);
  if (!lost) return round;
  const now = lost.ends.reduce((next, [user, need]) => wire(next, user, need), round);
  return { ...now, out: now.out!.map((entry) => entry.step.id === id ? { ...entry, joined: [...entry.joined ?? [], ...lost.ends] } : entry) };
}
/** Steps they expected to go dark that would have, if a step taken out hadn’t broken the link. */
export const cutFrom = (round: FuseRound) => lostLinks(round).filter(({ step }) => { const before = new Set(darkSteps(round)), after = darkSteps(joinEnds(round, step.id)); return after.some((id) => !before.has(id) && round.guess.includes(id)); });
export const wiresReady = (round: FuseRound) => Boolean(round.plan.trim()) && round.steps.length >= 2;

/** One wire run: out of a row, down or up a lane, and into the rows that need it. */
export interface Net { from: number; to: number[]; backup?: boolean }
/**
 * Which lane each wire run takes, nearest the lamps first. Two runs never share
 * a lane on the same row, because lines that touch would look joined.
 */
export function lanes(nets: readonly Net[]): number[] {
  const reach = nets.map((net) => [Math.min(net.from, ...net.to), Math.max(net.from, ...net.to)] as const), taken: (readonly [number, number])[][] = [], out = nets.map(() => 0);
  nets.map((_, index) => index).sort((a, b) => (reach[a][1] - reach[a][0]) - (reach[b][1] - reach[b][0]) || a - b).forEach((index) => {
    const [top, bottom] = reach[index];
    let lane = 0;
    while (taken[lane]?.some(([from, to]) => from <= bottom && to >= top)) lane += 1;
    (taken[lane] ??= []).push(reach[index]); out[index] = lane;
  });
  return out;
}

/* ---------- Moving through the round ---------- */
const has = (round: FuseRound, step: Settled) => round.done.includes(step);
export const hitStep = (round: FuseRound) => fuseShelfRound(round)?.snag.step ?? round.weak;
export const snagText = (round: FuseRound) => fuseShelfRound(round)?.snag.text ?? round.snag;
export function fuseStep(round: FuseRound): FuseStep {
  if (!has(round, 'wire') || !wiresReady(round)) return 'wire';
  if (!has(round, 'snag') || !round.steps.some((step) => step.id === round.weak) || !snagText(round).trim()) return 'snag';
  if (!has(round, 'guess')) return 'guess';
  return has(round, 'backup') && backupReady(round) ? 'keep' : 'backup';
}
export const settle = (round: FuseRound, step: Settled): FuseRound => ({ ...round, done: [...round.done.filter((entry) => entry !== step), step] });
const ORDER: Settled[] = ['wire', 'snag', 'guess', 'backup'];
/** Going back to a move undoes the ones after it. What was written stays, unless the wiring no longer has it. */
export const backTo = (round: FuseRound, step: Settled): FuseRound => ({ ...round, edit: undefined, part: undefined, done: round.done.filter((entry) => ORDER.indexOf(entry) < ORDER.indexOf(step)) });
/** After the wiring or the fuse has changed, anything said about steps that no longer fits is let go. */
export function tidy(round: FuseRound): FuseRound {
  const known = (ids: string[]) => ids.filter((id) => round.steps.some((step) => step.id === id)), out = new Set(darkSteps(round));
  const fit = (backup: Backup): Backup => { const covers = backup.covers && known(backup.covers).filter((id) => out.has(id)); return { ...backup, covers: backup.covers?.length && !covers?.length ? null : covers, needs: known(backup.needs) }; };
  return { ...round, guess: known(round.guess).filter((id) => id !== hitStep(round)), backup: fit(round.backup), tries: round.tries.map(fit) };
}

/** What goes dark when the fuse blows: the step it hits, and all that needs it. */
export const darkSteps = (round: FuseRound): string[] => { const hit = hitStep(round), out = downstream(round.steps, hit); return round.steps.filter((step) => step.id === hit || out.has(step.id)).map((step) => step.id); };
/** How many wires away from the blown fuse, for letting the dark spread along them. */
export function awayFrom(round: FuseRound): Record<string, number> {
  const away: Record<string, number> = { [hitStep(round)]: 0 };
  for (let near = [hitStep(round)], out = 1; near.length; out += 1) { near = round.steps.filter((step) => !(step.id in away) && step.needs.some((need) => near.includes(need))).map((step) => step.id); near.forEach((id) => { away[id] = out; }); }
  return away;
}
export function guessGap(round: FuseRound): { missed: PlanStep[]; extra: PlanStep[] } {
  const real = darkSteps(round).filter((id) => id !== hitStep(round));
  return { missed: round.steps.filter((step) => real.includes(step.id) && !round.guess.includes(step.id)), extra: round.steps.filter((step) => round.guess.includes(step.id) && !real.includes(step.id)) };
}

/* ---------- The backup ---------- */
export const picked = (round: FuseRound, backup = round.backup): { sign?: FuseShelfSign; fix?: FuseShelfFix } => { const shelf = fuseShelfRound(round); return { sign: shelf?.signs[backup.signPick ?? -1], fix: shelf?.fixes[backup.fixPick ?? -1] }; };
/** Whether there’s time depends on the sign, the snag and the backup, so a change to any of them asks again. */
export function setBackup(round: FuseRound, patch: Partial<Backup>): FuseRound {
  const now = { ...round.backup, ...patch }, moved = (['sign', 'time', 'then'] as const).some((key) => wordsOf(now[key]) !== wordsOf(round.backup[key]));
  return { ...round, backup: { ...now, inTime: moved && !('inTime' in patch) ? null : now.inTime } };
}
export function setSnag(round: FuseRound, patch: Partial<Pick<FuseRound, 'weak' | 'snag' | 'snagFrom'>>): FuseRound {
  const now = { ...round, ...patch };
  if (now.weak === round.weak && wordsOf(now.snag) === wordsOf(round.snag)) return now;
  const ask = (backup: Backup): Backup => ({ ...backup, inTime: null });
  return { ...now, backup: ask(now.backup), tries: now.tries.map(ask) };
}
/** Compared by its words, with the times in them kept: 9:30 is not 930. */
const wordsOf = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();
/** A made-up backup, worked out from its times and its wires. */
export function pickBackup(round: FuseRound, patch: Pick<Backup, 'signPick'> | Pick<Backup, 'fixPick'>): FuseRound {
  const backup = { ...round.backup, ...patch }, { sign, fix } = picked(round, backup);
  return { ...round, backup: { ...backup, sign: sign?.text ?? '', then: fix?.text ?? '', covers: fix ? [...fix.covers] : null, needs: fix ? [...fix.needs] : [], inTime: sign && fix ? fix.takes <= sign.left ? 'yes' : 'no' : null } };
}
export const backupReady = (round: FuseRound) => Boolean(round.backup.sign.trim() && round.backup.then.trim() && round.backup.inTime && round.backup.covers);
export type RunState = 'on' | 'late' | 'dead' | 'none';
export interface Run { state: RunState; dark: string[]; back: string[]; /** Steps the backup needed that are out. */ blocked: string[] }
/** The plan run again with the backup in place, by the same rule of light. */
export function rerun(round: FuseRound, backup = round.backup): Run {
  const out = darkSteps(round), blocked = backup.needs.filter((id) => out.includes(id)), hit = hitStep(round);
  const state: RunState = blocked.length ? 'dead' : backup.inTime === 'no' ? 'late' : !backup.covers?.length ? 'none' : 'on';
  if (state !== 'on') return { state, dark: out, back: [], blocked };
  const lit = new Set(round.steps.filter((step) => !out.includes(step.id) || backup.covers!.includes(step.id)).map((step) => step.id));
  for (const step of inOrder(round.steps)) if (step.id !== hit && step.needs.every((need) => lit.has(need))) lit.add(step.id);
  return { state, dark: out.filter((id) => !lit.has(id)), back: out.filter((id) => lit.has(id)), blocked };
}
export const nameOf = (round: Pick<FuseRound, 'steps'>, id: string) => round.steps.find((step) => step.id === id)?.text ?? '';
const quoted = (round: FuseRound, ids: string[]) => ids.map((id) => `“${bare(nameOf(round, id))}”`).join(', ').replace(/, ([^,]*)$/, ' and $1');
/** What the second run showed, in words. */
export function runSays(round: FuseRound, backup = round.backup): string {
  const run = rerun(round, backup), left = run.dark.length;
  if (run.state === 'none') return left > 1 ? 'You could do this, but it doesn’t bring any step back.' : 'This doesn’t bring that step back. Nothing else needed it.';
  if (run.state === 'dead') return `It doesn’t come on. It needs ${quoted(round, run.blocked)}, and that’s out too.`;
  if (run.state === 'late') { const { sign, fix } = picked(round, backup); return sign && fix ? `Too late. The warning leaves ${sign.left ? span(sign.left) : 'no time at all'}, and this takes ${span(fix.takes)}.` : 'Too late. You said there wouldn’t be time.'; }
  return !left ? round.use === 'plan' ? 'By the wires you drew, the rest could go ahead, as long as you spot the sign.' : 'Everything comes back on.' : `${run.back.length} of ${run.back.length + left} ${run.back.length === 1 ? 'comes' : 'come'} back on. ${left > 3 ? 'The rest stay dark.' : `Still dark: ${quoted(round, run.dark)}.`}`;
}
/** 45 is "45 minutes", 120 is "2 hours", 2880 is "2 days". */
export function span(minutes: number): string {
  const [value, unit] = minutes >= 1440 ? [minutes / 1440, 'day'] : minutes >= 60 && minutes % 60 === 0 ? [minutes / 60, 'hour'] : [minutes, 'minute'];
  return value === 0 ? 'no time' : `${value} ${unit}${value === 1 ? '' : 's'}`;
}
/** Only the sign is looked at, and it never stops anyone. */
export function signEar(round: FuseRound): string {
  const sign = same(round.backup.sign);
  if (!sign) return '';
  const words = new Set(sign.split(' ').filter((word) => word.length > 3)), snag = same(round.snag).split(' ').filter((word) => word.length > 3);
  if (sign === same(round.snag) || (snag.length > 2 && snag.every((word) => words.has(word)))) return 'That’s the snag itself. What would you notice before it?';
  if (/\b(feels?|feeling|seems?|going badly|goes wrong|worried|stressed|not working)\b/.test(sign)) return 'Could someone else see this too? A sign you can point to is harder to explain away.';
  return '';
}
/** Puts this backup to one side and clears the bench for another. */
export const tryAnother = (round: FuseRound): FuseRound => ({ ...backTo(round, 'backup'), part: 'then', tries: keepTry(round.tries, round.backup), swapped: { ...round.swapped, then: undefined }, backup: { ...emptyBackup(), ...(round.use === 'plan' ? { sign: round.backup.sign, signFrom: round.backup.signFrom, time: round.backup.time } : {}) } });
const sameBackup = (a: Backup, b: Backup) => a.sign === b.sign && a.then === b.then && a.time === b.time && a.inTime === b.inTime && String(a.covers) === String(b.covers) && String(a.needs) === String(b.needs);
const keepTry = (tries: Backup[], now: Backup) => now.then.trim() ? [...tries.filter((entry) => !sameBackup(entry, now)), now].slice(-3) : tries;
export const useTry = (round: FuseRound, index: number): FuseRound => { const chosen = round.tries[index]; return !chosen ? round : { ...settle({ ...round, edit: undefined, part: 'then', backup: chosen, tries: keepTry(round.tries.filter((_, at) => at !== index), round.backup) }, 'backup') }; };

const inBox = (round: FuseRound, field: Box): { text: string; from?: PieceOrigin } => field === 'snag' ? { text: round.snag, from: round.snagFrom } : field === 'sign' ? { text: round.backup.sign, from: round.backup.signFrom } : { text: round.backup.then };
const fillBox = (round: FuseRound, field: Box, text: string, from?: PieceOrigin): FuseRound => field === 'snag' ? setSnag(round, { snag: text, snagFrom: from }) : setBackup(round, field === 'sign' ? { sign: text, signFrom: from } : { then: text });
/** What was typed by hand, credited to whoever the words still belong to. */
export const typeInBox = (round: FuseRound, field: Box, text: string): FuseRound => fillBox(round, field, text, whose(round.ideas?.[field], text));
/** Puts a saved line or an idea into a box. Whatever was there, edited ideas included, can be put back. */
export function fillFrom(round: FuseRound, field: Box, words: string, from: PieceOrigin): FuseRound {
  const text = clip(words), was = inBox(round, field);
  const history = was.text.trim() && was.text.trim() !== text ? [...round.swapped?.[field] ?? [], { ...was, idea: round.ideas?.[field] }] : round.swapped?.[field];
  return fillBox({ ...round, ideas: { ...round.ideas, [field]: from === 'you' ? undefined : { text, from } }, swapped: { ...round.swapped, [field]: history } }, field, text, from);
}
export const takeFuseIdea = (round: FuseRound, field: 'snag' | 'sign', text: string): FuseRound => fillFrom(round, field, text, 'noesis');
export function putFuseWordsBack(round: FuseRound, field: Box): FuseRound {
  const was = round.swapped?.[field]?.at(-1);
  return !was ? round : fillBox({ ...round, ideas: { ...round.ideas, [field]: was.idea }, swapped: { ...round.swapped, [field]: round.swapped![field]!.slice(0, -1) } }, field, was.text, was.from);
}

/* ---------- What is kept ---------- */
const bare = (text: string) => text.trim().replace(/[.\s]+$/, '');
const starts = (text: string, words: RegExp) => bare(text).replace(words, '');
const credit = (from: PieceOrigin | undefined) => from === 'noesis' ? ' (Noesis’s idea)' : '';
/** Words a sign often starts with that aren't names. */
const PLAIN = /^(The|A|An|It|It[’']s|There|There[’']s|Nothing|Nobody|No|None|Not|Neither|Someone|Somebody|Something|Anyone|Everyone|Everything|People|Most|Many|More|Less|Few|Half|All|Any|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|My|Our|Your|Their|His|Her|This|That|These|Those|He|She|They|They[’']re|We|We[’']re|You|You[’']re|On|In|At|By|After|Before|Until|Still|Only|Rain|Raining|Snow|Snowing|Ice|Fog|Wind|Storms?|Heavy|Bad|Strong|High|Low|Hot|Cold|Late|Early|Weather|Traffic|Trains?|Bus|Buses|Flights?|Cars?|Roads?|Tickets?|Money|Payments?|Prices?|Costs?|Food|Guests?|Friends?|Kids|Children|Parents|Mum|Dad|Mom|Phone|Emails?|Messages?|Power|Water|Wifi|Deliver(y|ies)|Shops?|School|Work|Staff|Builders?|Bookings?|Sales|Numbers|Pain|Sleep|Feeling|Being|Getting|Having|Running|Waking|Missing)(?![\p{L}\p{N}])/u;
/** "If I haven’t heard by noon, I’ll arrange another way in." Works whether or not they typed the "if" and the "I’ll" themselves. */
export function ifThen(backup: Pick<Backup, 'sign' | 'time' | 'then' | 'signFrom'>, cut = (text: string) => text): string {
  const then = starts(backup.then, /^(then\s+)?(i[’']ll|i will|we[’']ll|we will)\s+/i).replace(/^then\s+/i, ''), sign = starts(backup.sign, /^(if|when)\s+/i), time = starts(backup.time, /^by\s+/i);
  const lower = (text: string) => /^[A-Z][a-z]/.test(text) ? `${text[0].toLowerCase()}${text.slice(1)}` : text;
  // "Rain" loses its capital and "Dana" keeps it. A sign of one word is a thing, not a name.
  const low = (text: string) => !/\s/.test(text) || PLAIN.test(text) ? lower(text) : text;
  return `If ${cut(low(sign))}${time ? ` by ${time}` : ''}${credit(backup.signFrom)}, I’ll ${cut(lower(then))}.`;
}
export function fuseLine(round: FuseRound): string {
  const full = lineAt(round, 1);
  return full.length <= FUSE_LINE_LIMIT ? full : [.8, .6, .45, .3].map((scale) => lineAt(round, scale)).find((line) => line.length <= FUSE_LINE_LIMIT) ?? clip(full, FUSE_LINE_LIMIT);
}
function lineAt(round: FuseRound, scale: number): string {
  const cut = (text: string, limit: number) => clip(bare(text), Math.floor(limit * scale)), list = (ids: string[], limit: number) => ids.map((id) => cut(nameOf(round, id), limit / ids.length)).join('; ');
  if (!backupReady(round)) return '';
  const run = rerun(round), stops = darkSteps(round).filter((id) => id !== hitStep(round)), said = ifThen(round.backup, (text) => cut(text, 220));
  if (round.use === 'shelf') return `A made-up round, ${round.plan}. ${said} ${runSays(round)}`;
  return [`${cut(round.plan, 120)}. The snag: ${cut(round.snag, 200)}${credit(round.snagFrom)}.`, stops.length ? `It stops ${cut(nameOf(round, round.weak), 90)}, and with it: ${list(stops, 260)}.` : `It stops ${cut(nameOf(round, round.weak), 90)}, and nothing else.`, said,
    run.state === 'late' ? 'But there wouldn’t be time.' : run.state === 'dead' ? `But that needs something that’s out too: ${list(run.blocked, 120)}.` : '',
    run.dark.length ? `That still leaves out: ${list(run.dark, 200)}.` : 'By my wires, the rest could then go ahead, if I spot the sign.', round.backup.inTime === 'unsure' && run.state !== 'late' ? 'I’m not sure there’d be time.' : ''].filter(Boolean).join(' ');
}
export const fuseContext = (round: FuseRound) => clip(round.use === 'shelf' ? `Where could this plan fail? ${round.plan}. A made-up round.` : `Where could this plan fail, and what would I do then? ${bare(round.plan)}.`, ROOM_FINDING_PROMPT_LIMIT);
/** A plan with a day to look back waits for it. The rest are simply kept. */
export const fuseKind = (round: FuseRound) => round.use === 'plan' && isDay(round.by) ? 'question' as const : 'answer' as const;

const packAt = (round: FuseRound, scale: number) => {
  const cut = (text: string, limit: number) => clip(text, Math.floor(limit * scale)), short = new Map(round.steps.map((step, index) => [step.id, round.use === 'shelf' ? step.id : `s${index}`])), ids = (list: string[]) => list.flatMap((id) => short.get(id) ?? []);
  const pack = (backup: Backup): Backup => ({ ...backup, sign: cut(backup.sign, 280), then: cut(backup.then, 280), covers: backup.covers && ids(backup.covers), needs: ids(backup.needs) });
  const { use, board, source, shelf, plan, weak, snagFrom, by, done, started } = round;
  return JSON.stringify({ use, board, source: source && { ...source, title: clip(source.title, 80) }, shelf, plan, steps: use === 'shelf' ? [] : round.steps.map((step) => ({ ...step, id: short.get(step.id)!, text: cut(step.text, STEP_TEXT_LIMIT), needs: ids(step.needs) })), weak: short.get(weak) ?? '', snag: cut(round.snag, 280), snagFrom, guess: ids(round.guess), backup: pack(round.backup), tries: round.tries.slice(-2).map(pack), by, done, started });
};
/** Kept whole when it fits. Quotation marks take more room once packed, so a very full round is shortened evenly. */
export const packFuse = (round: FuseRound): string => [1, .8, .6, .4].map((scale) => packAt(round, scale)).find((packed) => packed.length <= ROOM_FINDING_ROUND_LIMIT) ?? packAt(round, .25);
const texts = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');
const goodBackup = (value: unknown): value is Backup => { const backup = value as Backup; return !!backup && [backup.sign, backup.time, backup.then].every((text) => typeof text === 'string') && (backup.covers === null || texts(backup.covers)) && texts(backup.needs); };
export function readFuse(value: string | null | undefined): FuseRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as FuseRound;
    if (!round || !['plan', 'shelf'].includes(round.use) || ![round.board, round.plan, round.weak, round.snag, round.by, round.started].every((text) => typeof text === 'string')
      || !Array.isArray(round.steps) || !round.steps.every((step) => !!step && typeof step.id === 'string' && typeof step.text === 'string' && texts(step.needs)) || !texts(round.guess) || !texts(round.done) || !goodBackup(round.backup) || !Array.isArray(round.tries) || !round.tries.every(goodBackup)) return null;
    if (round.use !== 'shelf') return round;
    const shelf = fuseShelfRound(round);
    return shelf ? { ...round, steps: shelfFuse(shelf).steps } : null;
  } catch { return null; }
}

/* ---------- Looking back ---------- */
export type Came = 'none' | 'mine' | 'other';
export type Saw = 'time' | 'late' | 'no';
export type Used = 'worked' | 'partly' | 'unneeded' | 'no';
export const SAW: Record<Saw, string> = { time: 'Yes, in time', late: 'Yes, but too late', no: 'No, I missed it' };
export const USED: Record<Used, string> = { worked: 'Yes, and it did the job', partly: 'Yes, but it wasn’t enough', unneeded: 'I didn’t need it', no: 'No, I never got to it' };
export const SNAG_KINDS = { person: 'Someone was late or didn’t come', longer: 'It took longer than planned', broken: 'Something was missing or broken', money: 'Money', me: 'I ran out of energy or nerve', outside: 'Weather, illness or bad luck', mixup: 'A mix-up' } as const;
export type SnagKind = keyof typeof SNAG_KINDS;
export interface Review { came: Came; /** The kept snag that came. */ hit?: string; snag?: string; kind?: SnagKind; saw?: Saw; used?: Used }
const LOOKED = 'Looking back: ', SET_ASIDE = 'Set aside unanswered.';
const newest = (findings: readonly RoomFinding[]) => [...findings].sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || ''));
const said = (finding: RoomFinding): Partial<Review> & { by?: string } => { try { const value = JSON.parse(finding.round || '') as Review & { by?: string }; return value && typeof value === 'object' ? value : {}; } catch { return {}; } };
export const isPlanKept = (finding: RoomFinding) => finding.game === FUSE_GAME && !finding.answers && readFuse(finding.round)?.use === 'plan';
export interface KeptPlan { board: string; /** The newest line kept for this plan. */ kept: RoomFinding; round: FuseRound; /** Every snag kept for it, newest first. */ snags: { kept: RoomFinding; round: FuseRound }[]; answers: RoomFinding[]; review?: Review; reviewed?: RoomFinding; aside: boolean; due: string }
/** Every plan that was kept, with all its snags, and what was said when it was looked back on. */
export function keptPlans(findings: readonly RoomFinding[]): KeptPlan[] {
  const boards = new Map<string, { kept: RoomFinding; round: FuseRound }[]>();
  for (const kept of newest(findings)) { if (!isPlanKept(kept)) continue; const round = readFuse(kept.round)!; boards.set(round.board, [...boards.get(round.board) ?? [], { kept, round }]); }
  return [...boards].map(([board, snags]) => {
    const answers = newest(snags.flatMap(({ kept }) => answersFor(findings, kept, FUSE_GAME).filter((entry) => entry.answers)));
    const last = answers.find((entry) => said(entry).came || said(entry).by || entry.text === SET_ASIDE), reviewed = answers.find((entry) => said(entry).came && (entry.dateCreated || '') >= (snags[0].kept.dateCreated || ''));
    const moved = answers.find((entry) => isDay(said(entry).by));
    // A snag kept after the last date change brings its own day with it.
    const due = moved && (moved.dateCreated || '') > (snags[0].kept.dateCreated || '') ? said(moved).by! : snags[0].round.by;
    return { board, ...snags[0], snags, answers, reviewed, review: reviewed && said(reviewed) as Review, aside: last?.text === SET_ASIDE, due };
  });
}
export const waitingPlans = (findings: readonly RoomFinding[]) => keptPlans(findings).filter((plan) => !plan.review && !plan.aside && isDay(plan.due)).sort((a, b) => a.due.localeCompare(b.due));
export const plansFor = (findings: readonly RoomFinding[], key: string) => keptPlans(findings).filter((plan) => key && sourceKey(plan.round) === key);
export const isDue = (plan: Pick<KeptPlan, 'due'>, today = dayFrom(0)) => isDay(plan.due) && plan.due <= today;

export const reviewReady = (review: Partial<Review>): review is Review => review.came === 'none' || (review.came === 'other' && Boolean(review.snag?.trim())) || (review.came === 'mine' && Boolean(review.saw && review.used));
const SAW_LINE: Record<Saw, string> = { time: 'I saw the warning in time.', late: 'I saw the warning too late.', no: 'I missed the warning.' };
const USED_LINE: Record<Used, string> = { worked: 'I used the backup and it did the job.', partly: 'I used the backup, but it wasn’t enough.', unneeded: 'I didn’t need the backup.', no: 'I never got to the backup.' };
export function reviewDraft(plan: KeptPlan, review: Review) {
  const hit = plan.snags.find((entry) => entry.kept.id === review.hit) ?? plan.snags[0], words = clip(bare(review.snag ?? ''), 280);
  const text = review.came === 'none' ? `${LOOKED}nothing got in the way of “${bare(plan.round.plan)}”.`
    : review.came === 'mine' ? `${LOOKED}a snag I’d planned for came. ${clip(bare(hit.round.snag), 280)}. ${SAW_LINE[review.saw!]} ${USED_LINE[review.used!]}${words ? ` ${words}.` : ''}`
    : `${LOOKED}something I hadn’t planned for got in the way. ${words}.${plan.snags.length === 1 ? ` I’d planned for this: ${clip(bare(hit.round.snag), 200)}.` : ''}`;
  return { kind: 'answer' as const, text, prompt: clip(`About my plan: ${bare(plan.round.plan)}.`, ROOM_FINDING_PROMPT_LIMIT), game: FUSE_GAME, source: plan.kept.source, answers: plan.snags[0].kept.id, round: JSON.stringify({ ...review, snag: words || undefined, hit: review.came === 'mine' ? hit.kept.id : undefined }) };
}
const housekeeping = (plan: KeptPlan, text: string) => ({ kind: 'answer' as const, text, prompt: 'About a plan I tested in the fuse box.', game: FUSE_GAME, source: plan.kept.source, answers: plan.snags[0].kept.id });
export const laterPlanDraft = (plan: KeptPlan, by: string) => ({ ...housekeeping(plan, `Not yet. I’ll look on ${dayWords(by)}.`), round: JSON.stringify({ by }) });
export const asidePlanDraft = (plan: KeptPlan) => housekeeping(plan, SET_ASIDE);
/** The same wiring, with no snag on it yet. A different run of the plan gets its own look back. */
export const sameWiring = (round: FuseRound, another = false, by = round.by): FuseRound => ({ ...emptyFuse(round.plan), source: round.source, steps: round.steps, ...(another && { board: round.board, by }), done: another ? ['wire'] : [] });

/** Snags that got in the way before without having been planned for, newest first. */
export const missedBefore = (findings: readonly RoomFinding[]) => keptPlans(findings).flatMap((plan) => plan.review?.came === 'other' && plan.review.snag ? [{ plan: plan.round.plan, snag: plan.review.snag, kind: plan.review.kind }] : []);
export const KIND_ENOUGH = 3;
export interface Ledger { all: number; smooth: number; mine: number; missed: number; sawInTime: number; used: number; kinds: { kind: SnagKind; plans: number }[] }
export function fuseLedger(findings: readonly RoomFinding[]): Ledger {
  const done = keptPlans(findings).filter((plan) => plan.review), mine = done.filter((plan) => plan.review!.came === 'mine'), missed = done.filter((plan) => plan.review!.came === 'other');
  // The same plan run every week is one plan, so it can't look like a pattern on its own.
  const kinds = (Object.keys(SNAG_KINDS) as SnagKind[]).map((kind) => ({ kind, plans: new Set(missed.filter((plan) => plan.review!.kind === kind).map((plan) => same(plan.round.plan))).size })).filter((entry) => entry.plans > 1).sort((a, b) => b.plans - a.plans);
  return { all: done.length, smooth: done.length - mine.length - missed.length, mine: mine.length, missed: missed.length, sawInTime: mine.filter((plan) => plan.review!.saw === 'time').length, used: mine.filter((plan) => ['worked', 'partly'].includes(plan.review!.used ?? '')).length, kinds };
}
/** Counts, said plainly. A kind of snag is only called a habit when three different plans share it. */
export function ledgerSays(ledger: Ledger): string[] {
  const { all, smooth, mine, missed, sawInTime, used, kinds } = ledger, met = mine + missed, top = kinds[0];
  if (!all) return [];
  return [
    all === 1 ? smooth ? 'One plan looked back on. It went smoothly, so the backup hasn’t been tested yet.' : `One plan looked back on. ${mine ? 'You’d named the snag that came.' : 'The snag that came wasn’t one you’d named.'}`
      : `${all} plans looked back on. ${met ? `${met} met a snag, and you’d named ${mine === met ? met === 1 ? 'it' : 'all of them' : mine ? `${mine} of them` : met === 1 ? 'a different one' : 'none of them'}.` : 'None of them met a snag.'}`,
    mine > 1 ? `When one you’d named came, you saw the warning in time ${sawInTime} of ${mine} times and used the backup ${used} of ${mine}.` : '',
    top ? top.plans >= KIND_ENOUGH ? `“${SNAG_KINDS[top.kind]}” caught you out in ${top.plans} different plans. Try it as the snag on your next one.` : `“${SNAG_KINDS[top.kind]}” caught you out twice. Two is too few to call a habit, but it’s worth a look.` : '',
    all > 1 ? 'This only counts plans you came back to.' : ''].filter(Boolean);
}

/* ---------- Saved words as steps ---------- */
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': '’', nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: ', ', hellip: '…' };
/** The lines of a page of writing, so a list of things to do arrives as steps. */
export function planLines(html: string, limit = 14): string[] {
  const text = html.replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|li|div|h[1-6]|blockquote|tr)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&(#39|[a-z]+);/gi, (all, name: string) => ENTITIES[name.toLowerCase()] ?? all);
  const seen = new Set<string>();
  return text.split('\n').map((line) => line.replace(/^\s*(?:[-*•–]|\d+[.)])\s+(?:\[[ x]\]\s*)?/i, '').replace(/\s+/g, ' ').trim()).filter((line) => { const key = same(line); if (key.length < 3 || seen.has(key)) return false; seen.add(key); return true; }).slice(0, limit);
}

/* ---------- Ask Noesis on the board ---------- */
export type FuseAsk = 'snag' | 'knock' | 'warning' | 'ask';
export const FUSE_ASKS: Record<FuseAsk, { label: string; action: ContextualAiAction }> = {
  snag: { label: 'Introduce a plausible snag', action: 'fuse_plausible_snag' },
  knock: { label: 'Follow the knock-on effects', action: 'fuse_knock_on' },
  warning: { label: 'Help me pick an early warning', action: 'fuse_early_warning' },
  ask: { label: 'Ask my own question', action: 'fuse_own_question' },
};
export function fuseAskWaits(ask: FuseAsk, round: FuseRound, stuck: boolean): string | null {
  if (round.steps.length < 2) return 'Put at least two steps on the board first.';
  if (ask === 'ask') return null;
  const step = fuseStep(round), tripped = has(round, 'guess');
  if (round.use === 'shelf' && ask !== 'knock') return 'Everything you need is in this round.';
  if (ask === 'snag') return stuck || round.snag.trim() ? null : 'Name one yourself first.';
  if (step === 'wire' || step === 'snag') return 'Choose the snag first.';
  if (ask === 'knock') return tripped || (stuck && round.use === 'plan') ? null : 'Say what goes dark first.';
  return stuck || round.backup.sign.trim() ? null : 'Name a sign yourself first.';
}
export function fuseMemory(round: FuseRound): string[] {
  const tripped = has(round, 'guess'), snag = has(round, 'snag') ? snagText(round) : round.use === 'plan' ? round.snag : '', shelf = fuseShelfRound(round), backup = round.backup;
  return [`${round.use === 'shelf' ? 'A made-up practice plan' : 'The user’s plan'}: ${round.plan.trim()}${shelf ? `. ${shelf.setup}` : ''}`,
    ...inOrder(round.steps).map((step) => `Step: ${step.text}${step.needs.length ? ` (needs first: ${step.needs.map((id) => nameOf(round, id)).join('; ')})` : ' (needs nothing first)'}`),
    ...(round.weak ? [`The step the user thinks is most likely to fail: ${nameOf(round, round.weak)}`] : ['The user has not marked a weak step yet.']),
    ...(snag.trim() ? [`The snag: ${snag.trim()}${round.snagFrom === 'noesis' && round.use === 'plan' ? ' (suggested by Noesis)' : ''}`] : ['The user has not named a snag yet.']),
    ...(tripped ? [`Steps that stop, going by the wires the user drew: ${darkSteps(round).map((id) => nameOf(round, id)).join('; ')}`] : ['The user has not said yet what would stop.']),
    ...(backup.sign.trim() ? [`The warning the user chose: ${backup.sign.trim()}${backup.time.trim() ? ` by ${backup.time.trim()}` : ''}`] : tripped ? ['The user has not chosen a warning yet.'] : []),
    ...(backup.then.trim() ? [`The user’s backup: ${backup.then.trim()}`] : [])];
}
export function fuseEnvelope(ask: FuseAsk, round: FuseRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = FUSE_ASKS[ask];
  return { ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'fuse-round', itemMemory: fuseMemory(round),
    linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined, reasoningDepth: depth };
}
export const readFuseReplies = (ask: FuseAsk, content: string, records: readonly RoundRecord[]): BoardReply[] => readBoardReplies(ask === 'ask' || ask === 'snag' ? 1 : 2, content, records);
