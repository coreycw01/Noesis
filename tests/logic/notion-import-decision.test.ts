import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkImportable,
  importReview,
  importedQuestion,
  questionTextOf,
  statusFromStage,
  type DiscoveredRow,
} from '../../src/lib/notion/import-decision';
import { shouldRaise } from '../../src/lib/notion/attention';
import type { NotionReviewItem } from '../../src/lib/notion/types';

function row(overrides: Partial<DiscoveredRow> = {}): DiscoveredRow {
  return {
    collection: 'inquiries',
    notionPageId: 'page-1',
    notionUrl: 'https://www.notion.so/page1',
    title: 'Do we discover who we are through introspection or through the choices we make?',
    question: 'Do we discover who we are through introspection or through the choices we make?',
    conclusion: '',
    userWords: 'I like all three.',
    aiAnalysis: 'Proposed alternatives. None endorsed.',
    stage: 'Developing',
    endorsement: 'Exploring',
    lastEditedTime: '2026-12-07T00:00:00.000Z',
    candidateAnswers: [],
    ...overrides,
  };
}

let counter = 0;
const ids = () => `id-${(counter += 1)}`;
const NOW = '2026-12-07T12:00:00.000Z';

test('a row with a question is importable; one with neither question nor title is not', () => {
  assert.equal(checkImportable(row()).importable, true);

  const empty = checkImportable(row({ question: '  ', title: '' }));
  assert.equal(empty.importable, false);
  assert.equal(empty.refusal, 'no_question_text');

  // The title alone is enough — assistants often set only that.
  assert.equal(checkImportable(row({ question: '' })).importable, true);
  assert.equal(questionTextOf(row({ question: '' })), row().title);
});

test('only inquiries import; the other collections are refused with a reason', () => {
  for (const collection of ['concepts', 'positions', 'practices', 'evolution'] as const) {
    const check = checkImportable(row({ collection }));
    assert.equal(check.importable, false, `${collection} must not import`);
    assert.equal(check.refusal, 'not_importable_collection');
    assert.match(check.explanation!, /structure/);
  }
});

test('a Notion stage never imports as an answered inquiry', () => {
  assert.equal(statusFromStage('Draft'), 'captured');
  assert.equal(statusFromStage('Developing'), 'clarifying');
  assert.equal(statusFromStage('Review ready'), 'gathering_evidence');
  // The point: an assistant marking a row Reviewed is not the user concluding.
  assert.equal(statusFromStage('Reviewed'), 'comparing_answers');
  for (const stage of ['Draft', 'Developing', 'Review ready', 'Reviewed'] as const) {
    assert.notEqual(statusFromStage(stage), 'answered');
    assert.notEqual(statusFromStage(stage), 'resolved');
  }
});

test('candidate answers import as separate structured records, keeping each field', () => {
  const { question, answerIds } = importedQuestion(row({
    candidateAnswers: [
      { notionPageId: 'a1', statement: 'Introspection reveals internal motives and values.', confidence: 40, support: 'Direct access to reasons.', objection: 'Reports are unreliable.' },
      { notionPageId: 'a2', statement: 'Action reveals dispositions through behaviour.' },
      { notionPageId: 'a3', statement: '   ' },
    ],
  }), { now: NOW, newId: ids });

  assert.equal(question.candidateAnswers?.length, 2, 'the blank statement is dropped');
  const [first, second] = question.candidateAnswers!;
  assert.equal(first.statement, 'Introspection reveals internal motives and values.');
  assert.equal(first.confidence, 40);
  assert.equal(first.support, 'Direct access to reasons.');
  assert.equal(first.objection, 'Reports are unreliable.');
  // Absent fields stay absent rather than becoming empty strings.
  assert.equal('confidence' in second, false);
  assert.equal('support' in second, false);

  assert.deepEqual(answerIds.map((entry) => entry.notionPageId), ['a1', 'a2']);
  assert.equal(answerIds[0].answerId, first.id);
});

test("the user's words and the model's output import as separate notes", () => {
  const { question } = importedQuestion(row(), { now: NOW, newId: ids });
  const notes = question.investigationNotes!;
  assert.equal(notes.length, 2);

  const mine = notes.find((note) => note.origin === 'user')!;
  const model = notes.find((note) => note.origin === 'ai-assisted')!;
  assert.equal(mine.text, 'I like all three.', 'the user\'s words are carried verbatim');
  assert.equal(model.text, 'Proposed alternatives. None endorsed.');
  assert.notEqual(mine.text, model.text);
});

test('an imported inquiry is flagged ready for review only when Notion says so', () => {
  const developing = importedQuestion(row({ stage: 'Developing' }), { now: NOW, newId: ids });
  assert.equal(developing.question.condition, undefined);
  assert.equal(developing.question.stage, 'question');

  for (const stage of ['Review ready', 'Reviewed'] as const) {
    const ready = importedQuestion(row({ stage }), { now: NOW, newId: ids });
    assert.equal(ready.question.condition, 'ready_for_review');
  }
});

test('no field of an imported question is undefined, so Firestore accepts it', () => {
  const { question } = importedQuestion(row({ userWords: '', aiAnalysis: '', conclusion: '' }), {
    now: NOW, newId: ids,
  });
  for (const [key, value] of Object.entries(question)) {
    assert.notEqual(value, undefined, `${key} must be absent rather than undefined`);
  }
  assert.equal('candidateAnswers' in question, false);
  assert.equal('investigationNotes' in question, false);
  assert.equal('resolutionSummary' in question, false);
});

test('the review item explains what approving will do and links the row', () => {
  const item = importReview({
    workspaceId: 'noesis:uid',
    row: row({ candidateAnswers: [
      { notionPageId: 'a1', statement: 'One.' },
      { notionPageId: 'a2', statement: 'Two.' },
    ] }),
  });

  assert.equal(item.kind, 'Import');
  assert.equal(item.decision, 'Pending');
  assert.equal(item.notionPageId, 'page-1');
  assert.equal(item.comparisonUrl, 'https://www.notion.so/page1');
  assert.match(item.evidence, /2 candidate answers/);
  assert.match(item.evidence, /writes the identifier/);
});

test('editing the question in Notion does not raise a second import for the same row', () => {
  const first = importReview({ workspaceId: 'w', row: row() });
  const edited = importReview({ workspaceId: 'w', row: row({ question: 'A different wording entirely?' }) });
  assert.equal(first.dedupeKey, edited.dedupeKey);

  const stored: NotionReviewItem[] = [{
    ...first, id: 'item-1', createdAt: NOW, updatedAt: NOW,
  }];
  assert.equal(shouldRaise(edited.dedupeKey, stored).raise, false);
});

test('a rejected import is never raised again', () => {
  const item = importReview({ workspaceId: 'w', row: row() });
  const stored: NotionReviewItem[] = [{
    ...item, id: 'item-1', decision: 'Rejected', createdAt: NOW, updatedAt: NOW,
  }];
  const decision = shouldRaise(item.dedupeKey, stored);
  assert.equal(decision.raise, false);
  assert.equal(decision.reason, 'decided');
});

test('two different rows raise two different items', () => {
  const a = importReview({ workspaceId: 'w', row: row({ notionPageId: 'page-1' }) });
  const b = importReview({ workspaceId: 'w', row: row({ notionPageId: 'page-2' }) });
  assert.notEqual(a.dedupeKey, b.dedupeKey);
});

test('the same row in another workspace is a different item', () => {
  const a = importReview({ workspaceId: 'noesis:one', row: row() });
  const b = importReview({ workspaceId: 'noesis:two', row: row() });
  assert.notEqual(a.dedupeKey, b.dedupeKey);
});
