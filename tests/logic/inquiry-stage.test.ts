import assert from 'node:assert/strict';
import test from 'node:test';
import { inquiryMilestones, inquiryStage, inquiryStageNextStep, INQUIRY_STAGES } from '../../src/lib/inquiry-state';
import type { Question } from '../../src/lib/types';

const base = (patch: Partial<Question> = {}): Question => ({
  id: 'q', text: 'Is attention a moral act?', status: 'open', dateCreated: '2026-12-01', ...patch,
} as Question);
const framed = { whyItMatters: 'It changes how I read.', currentIntuition: 'Partly.', assumptions: ['Attention is chosen'], sourceIds: ['s1'] };
const answers = [{ id: 'a', statement: 'Yes' }, { id: 'b', statement: 'No' }] as Question['candidateAnswers'];

test('an inquiry waiting only for its resolution summary is ready, not framing', () => {
  const q = base({ ...framed, candidateAnswers: answers, answer: 'Yes, mostly.' });
  assert.equal(inquiryStage(q), 'ready');
  assert.equal(inquiryStageNextStep(q), 'Write the resolution summary and choose an outcome.');
});

test('each inquiry has exactly one stage, in the order the board shows them', () => {
  assert.equal(inquiryStage(base()), 'assumptions');
  assert.equal(inquiryStage(base({ assumptions: ['x'] })), 'evidence');
  assert.equal(inquiryStage(base({ assumptions: ['x'], sourceIds: ['s'] })), 'framing');
  assert.equal(inquiryStage(base({ ...framed, candidateAnswers: answers })), 'weighing');
  assert.equal(inquiryStage(base({ ...framed, status: 'resolved' })), 'complete');
  assert.deepEqual(INQUIRY_STAGES.map((stage) => stage.id), ['framing', 'assumptions', 'evidence', 'weighing', 'ready', 'complete']);
});

test('the next step follows the stage', () => {
  assert.equal(inquiryStageNextStep(base({ assumptions: ['x'], sourceIds: ['s'] })), 'Say why this question matters.');
  assert.equal(inquiryStageNextStep(base({ ...framed, candidateAnswers: [answers![0]] })), 'Add a second answer to weigh against the first.');
  assert.equal(inquiryStageNextStep(base({ ...framed, candidateAnswers: answers })), 'Weigh a piece of evidence for or against an answer.');
});

test('the meter reads its steps from the record', () => {
  const q = base({ ...framed, candidateAnswers: answers, evidenceRecords: [{ id: 'e', candidateId: 'a', claim: 'Seen it', direction: 'supports', strength: 'strong', type: 'observation', reliability: 'medium', origin: '', notes: '', date: '2026-12-02' }] as unknown as Question['evidenceRecords'] });
  assert.deepEqual(inquiryMilestones(q).map((step) => step.done), [true, true, true, false]);
  assert.deepEqual(inquiryMilestones(base({ status: 'resolved' })).map((step) => step.done), [true, true, true, true]);
});
