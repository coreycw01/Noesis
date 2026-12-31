/**
 * What is missing from a set, and what the set is made of.
 *
 * The Context Desk is the only surface in Noesis that holds records from
 * different pages at once, so it is the only one that can say "two things here
 * cite a book you have not brought" or "this is all inquiries". Both answers
 * come from links the workspace already stores — nothing here calls a model.
 */

/** The parts of a desk record these rules read. */
export interface DeskItem {
  key: string;
  type: string;
  label: string;
  sourceIds: readonly string[];
  conceptIds: readonly string[];
  /** Inquiries only: still open, so still worth pulling in. */
  open?: boolean;
}

export interface DeskSuggestion {
  key: string;
  /** Why this one, in words a person can disagree with. */
  why: string;
}

/** A source two or more records lean on is probably worth having present. */
const SHARED_BY = 2;

/**
 * Records worth bringing onto the desk, newest rule last so the earlier ones
 * win a tie. Each rule names its reason; none of them guesses.
 */
export function deskSuggestions(
  onDesk: readonly DeskItem[],
  pool: readonly DeskItem[],
  nameFor: (key: string) => string,
  limit = 3,
): DeskSuggestion[] {
  const seated = new Set(onDesk.map((item) => item.key));
  const out: DeskSuggestion[] = [];
  const take = (key: string, why: string) => {
    if (seated.has(key) || out.some((item) => item.key === key)) return;
    out.push({ key, why });
  };

  // 1. A source several records on the desk cite, which is not itself here.
  const citedBy = new Map<string, number>();
  for (const item of onDesk) {
    for (const sourceId of new Set(item.sourceIds)) {
      // A source sitting on the desk cites itself; that is not a suggestion.
      if (item.type === 'source') continue;
      citedBy.set(sourceId, (citedBy.get(sourceId) || 0) + 1);
    }
  }
  const sources = pool.filter((item) => item.type === 'source');
  for (const [sourceId, count] of [...citedBy].sort((a, b) => b[1] - a[1])) {
    if (count < SHARED_BY) continue;
    const source = sources.find((item) => item.sourceIds.includes(sourceId) || item.key.endsWith(sourceId));
    if (source) take(source.key, `Cited by ${count} records on this desk, but not here`);
  }

  // 2. An inquiry still open on a concept that is on the desk.
  const concepts = new Set(onDesk.flatMap((item) => item.conceptIds));
  for (const item of pool) {
    if (item.type !== 'inquiry' || !item.open) continue;
    const shared = item.conceptIds.find((id) => concepts.has(id));
    if (shared) take(item.key, `Still open on ${nameFor(shared)}, which is on this desk`);
  }

  // 3. A concept two or more records are about, which is not here as a record
  //    of its own — the definition everything is leaning on, unstated.
  const aboutCount = new Map<string, number>();
  for (const item of onDesk) {
    if (item.type === 'concept') continue;
    for (const id of new Set(item.conceptIds)) aboutCount.set(id, (aboutCount.get(id) || 0) + 1);
  }
  const onDeskConcepts = new Set(onDesk.filter((item) => item.type === 'concept').flatMap((item) => item.conceptIds));
  for (const [conceptId, count] of [...aboutCount].sort((a, b) => b[1] - a[1])) {
    if (count < SHARED_BY || onDeskConcepts.has(conceptId)) continue;
    const concept = pool.find((item) => item.type === 'concept' && item.conceptIds.includes(conceptId));
    if (concept) take(concept.key, `${count} records here are about it, but the concept itself is not`);
  }

  return out.slice(0, limit);
}

export interface DeskComposition {
  /** Kinds present, most numerous first. */
  counts: Array<{ type: string; count: number }>;
  kinds: number;
  total: number;
  /** Whether the spread is worth remarking on, and what to say. */
  tone: 'empty' | 'thin' | 'fair' | 'good';
  verdict: string;
}

/**
 * What the desk is made of.
 *
 * A set drawn from one page is usually a weak request: a review finds tension
 * between things, and there is little tension among six annotations from the
 * same book. The count of *kinds* is the signal, not the count of records.
 */
export function deskComposition(onDesk: readonly DeskItem[], labelFor: (type: string) => string): DeskComposition {
  const counts = new Map<string, number>();
  for (const item of onDesk) counts.set(item.type, (counts.get(item.type) || 0) + 1);
  const ordered = [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([type, count]) => ({ type, count }));
  const kinds = ordered.length;
  const total = onDesk.length;

  if (!total) return { counts: ordered, kinds, total, tone: 'empty', verdict: 'Nothing on the desk yet.' };
  if (kinds === 1) {
    const only = labelFor(ordered[0].type).toLowerCase();
    return {
      counts: ordered, kinds, total, tone: 'thin',
      verdict: `All ${only}${only.endsWith('s') ? '' : 's'}. A set drawn from one place rarely turns up a tension.`,
    };
  }
  if (kinds >= 4) {
    return {
      counts: ordered, kinds, total, tone: 'good',
      verdict: `${kinds} kinds of record from across the workspace — the kind of set worth a review.`,
    };
  }
  return {
    counts: ordered, kinds, total, tone: 'fair',
    verdict: `${kinds} kinds of record. Adding a different kind usually sharpens what comes back.`,
  };
}

/** Words a question is full of and which say nothing about which records it wants. */
const STOPWORDS = new Set([
  'about', 'across', 'after', 'again', 'against', 'all', 'already', 'missing', 'question', 'questions', 'am', 'and', 'any', 'are', 'because',
  'been', 'being', 'between', 'both', 'but', 'can', 'could', 'did', 'does', 'doing', 'done',
  'down', 'each', 'even', 'ever', 'every', 'for', 'from', 'get', 'has', 'have', 'having', 'here',
  'how', 'into', 'its', 'just', 'like', 'make', 'many', 'might', 'more', 'most', 'much', 'must',
  'my', 'not', 'now', 'off', 'one', 'only', 'other', 'our', 'out', 'over', 'own', 'really',
  'record', 'records', 'same', 'say', 'see', 'should', 'since', 'some', 'still', 'such', 'than',
  'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'thing', 'things', 'this',
  'those', 'through', 'too', 'under', 'until', 'upon', 'very', 'was', 'way', 'well', 'were',
  'what', 'when', 'where', 'which', 'while', 'who', 'why', 'will', 'with', 'would', 'you', 'your',
]);

export interface QuestionProposal {
  key: string;
  /** Why this record answers to that question, in words you can overrule. */
  why: string;
}

/**
 * The records a question is asking about.
 *
 * This is the half of the work the Context Desk makes you do by hand. Name a
 * concept in a question and the concept comes, along with what is open on it
 * and what argues about it; name nothing and only plain word matches come
 * back. Every proposal says why, because a wrong guess you can see is worth
 * more than a right one you cannot.
 */
export function proposeFromQuestion(
  question: string,
  pool: readonly DeskItem[],
  conceptNames: ReadonlyMap<string, string>,
  limit = 6,
): QuestionProposal[] {
  const asked = ` ${question.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ')} `;
  if (asked.trim().length < 3) return [];

  // Concepts the question names outright carry the most weight.
  const named = new Set<string>();
  for (const [id, name] of conceptNames) {
    const needle = name.toLowerCase().trim();
    if (needle.length >= 3 && asked.includes(` ${needle} `)) named.add(id);
  }
  // A word that matches a fifth of everything is not telling you anything.
  // Drop it rather than let it drag in records the question never meant.
  const common = Math.max(3, Math.floor(pool.length * 0.2));
  const terms = asked.trim().split(' ')
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word))
    .filter((word) => pool.filter((item) => item.label.toLowerCase().includes(word)).length <= common);

  const scored: Array<{ key: string; why: string; score: number; label: string }> = [];
  for (const item of pool) {
    const shared = item.conceptIds.find((id) => named.has(id));
    const sharedName = shared ? conceptNames.get(shared) : undefined;
    if (item.type === 'concept' && item.conceptIds.some((id) => named.has(id))) {
      scored.push({ key: item.key, why: 'You named this concept', score: 100, label: item.label });
      continue;
    }
    if (sharedName) {
      if (item.type === 'inquiry' && item.open) scored.push({ key: item.key, why: `Still open on ${sharedName}`, score: 80, label: item.label });
      else if (item.type === 'position') scored.push({ key: item.key, why: `A position about ${sharedName}`, score: 70, label: item.label });
      else if (item.type === 'practice') scored.push({ key: item.key, why: `Tests something about ${sharedName}`, score: 60, label: item.label });
      else scored.push({ key: item.key, why: `About ${sharedName}`, score: 50, label: item.label });
      continue;
    }
    const hit = terms.find((term) => item.label.toLowerCase().includes(term));
    if (hit) scored.push({ key: item.key, why: `Mentions “${hit}”`, score: 40, label: item.label });
  }

  return scored
    .sort((left, right) => right.score - left.score || left.label.localeCompare(right.label))
    .slice(0, limit)
    .map(({ key, why }) => ({ key, why }));
}

export interface DeskStarter {
  /** What it is about, in the record's own words. */
  about: string;
  type: string;
  question: string;
  /** The record it starts from, then what is linked to it. */
  keys: string[];
}

/** How many linked records a starter brings with the one it starts from. */
const STARTER_LINKS = 4;

/**
 * Ready-made places to begin, one per kind of record: a question together with
 * the records it should read, so the first request is one press away. `pool`
 * is newest first. Nothing is offered on a record with nothing linked to it,
 * because there would be nothing for the question to read it against.
 */
export function deskStarters(pool: readonly DeskItem[]): DeskStarter[] {
  const shared = (left: DeskItem, right: DeskItem) =>
    left.sourceIds.filter((id) => right.sourceIds.includes(id)).length + left.conceptIds.filter((id) => right.conceptIds.includes(id)).length;
  const linked = (lead: DeskItem) => pool.filter((item) => item.key !== lead.key)
    .map((item, order) => ({ item, order, score: shared(lead, item) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || left.order - right.order)
    .map(({ item }) => item);
  const out: DeskStarter[] = [];
  const offer = (type: string, question: string, fits: (item: DeskItem) => boolean = () => true) => {
    for (const lead of pool) {
      if (lead.type !== type || !fits(lead)) continue;
      const beside = linked(lead).slice(0, STARTER_LINKS);
      if (!beside.length) continue;
      out.push({ about: lead.label, type, question, keys: [lead.key, ...beside.map((item) => item.key)] });
      return;
    }
  };
  offer('inquiry', 'What do my records already say about this question, and what is still missing?', (item) => Boolean(item.open));
  offer('position', 'What in my own records would most weaken this position?');
  offer('source', 'What has this source changed in what I think, and what have I left unanswered?');
  offer('concept', 'Do I use this concept to mean the same thing everywhere?');
  return out;
}
