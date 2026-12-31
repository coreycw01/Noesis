import assert from 'node:assert/strict';
import test from 'node:test';
import { CALIPER_STEPS, caliperForConcept, caliperLine, countWords, furthestStep, moveTo, newCaliper, packCaliper, readCaliper, whyNotCloser, write, definitionAt, definitionStep, keepLengths, foldShares, foldWords, putDefinitionInUse, writeDefinitionAt } from '../../src/lib/caliper-steps';

const say = (count: number) => Array.from({ length: count }, (_, index) => `w${index}`).join(' ');

test('the steps are 40, 20, 10, 5 and 1', () => assert.deepEqual([...CALIPER_STEPS], [40, 20, 10, 5, 1]));

test('the jaws close one step at a time, and only on words that fit', () => {
  let words = newCaliper('Courage');
  assert.equal(moveTo(words, 1).at, 0, 'nothing written yet');
  words = write(words, say(41));
  assert.equal(moveTo(words, 1).at, 0, 'one word too many');
  assert.equal(whyNotCloser(words), 'Cut 1 more word to fit.');
  words = moveTo(write(words, say(40)), 4);
  assert.equal(words.at, 1, 'cannot skip a step');
  assert.equal(countWords(words.texts[1]), 40, 'the next step starts from the words before it');
  assert.equal(whyNotCloser(words), 'Cut 20 more words to fit.');
});

test('opening the jaws again shows what was written', () => {
  let words = newCaliper('Courage');
  for (const count of [40, 20, 10, 5, 1]) { words = write(words, say(count)); words = moveTo(words, words.at + 1); }
  assert.equal(words.at, 4);
  words = moveTo(words, 0);
  assert.equal(countWords(words.texts[words.at]), 40);
  assert.equal(moveTo(words, 4).at, 4, 'and closes straight back');
});

test('breaking a wide step still lets the jaws open', () => {
  let words = moveTo(write(moveTo(write(newCaliper('Courage'), 'act rightly despite fear'), 1), 'act despite fear'), 2);
  words = { ...words, texts: words.texts.map((text, step) => step === 0 ? '' : text) };
  assert.equal(furthestStep(words), 0);
  assert.equal(moveTo(words, 1).at, 1);
  assert.equal(moveTo(words, 4).at, 2, 'and never opens when asked to close');
});

test('a concept opens on its own definition', () => {
  const words = caliperForConcept({ id: 'c1', name: 'Courage', description: ' Acting well while afraid. ' });
  assert.equal(words.texts[0], 'Acting well while afraid.');
  assert.equal(words.conceptId, 'c1');
});

test('the kept line leads with the shortest version', () => {
  let words = moveTo(write(newCaliper('Courage'), 'Acting well while afraid.'), 1);
  words = write(words, 'Acting while afraid');
  assert.equal(caliperLine(words), 'Courage, in 20 words: Acting while afraid. In 40: Acting well while afraid.');
  assert.equal(caliperLine(newCaliper('Courage')), '');
});

test('a caliper survives being saved, and an older one opens on its wording', () => {
  const words = moveTo(write(newCaliper('Courage'), 'Acting while afraid'), 1);
  assert.deepEqual(readCaliper(packCaliper(words)), words);
  const old = readCaliper(JSON.stringify({ word: 'Rich', wording: 'Never worrying about money', first: '', cases: [], source: { type: 'concept', id: 'c2', title: 'Rich' } }));
  assert.equal(old?.texts[0], 'Never worrying about money');
  assert.equal(old?.conceptId, 'c2');
  for (const bad of [null, '', '{', '{}', '{"word":"x","texts":["a"]}', 'null']) assert.equal(readCaliper(bad), null);
});

test('a concept is read at every length: its own wording there, or the definition where it fits', () => {
  const concept = { description: 'Governing myself for an end I value', definitionLengths: ['', '', '', '', 'Self-governance'] };
  assert.equal(definitionStep(concept), 2, 'seven words sit at ten');
  assert.deepEqual([0, 2, 3, 4].map((step) => definitionAt(concept, step).from), ['definition', 'definition', 'none', 'own']);
  assert.equal(definitionStep({ description: Array(60).fill('word').join(' ') }), 0, 'a long one stays at the widest');
});

test('writing a length leaves the definition alone, except at the step it sits at', () => {
  const concept = { description: 'Governing myself for an end I value' };
  assert.deepEqual(writeDefinitionAt(concept, 3, 'Governing myself for something'), { ...concept, definitionLengths: ['', '', '', 'Governing myself for something', ''] });
  assert.equal(writeDefinitionAt(concept, 2, 'Holding myself to it').description, 'Holding myself to it');
  assert.equal(writeDefinitionAt({ description: '' }, 4, 'Freedom').description, 'Freedom');
});

test('putting another length in use keeps the one it replaces', () => {
  const next = putDefinitionInUse({ description: 'Governing myself for an end I value', definitionLengths: ['', '', '', '', 'Self-governance'] }, 4);
  assert.deepEqual(next, { description: 'Self-governance', definitionLengths: ['', '', 'Governing myself for an end I value', '', ''] });
});

test('closing the jaw cuts words one after another and ends on the narrower wording', () => {
  const line = foldWords('Governing myself over and over for an end I value.', 'Governing myself for something I value'), at = (share: number) => { const shares = foldShares(line, share); return line.filter((_, index) => shares[index] === 1).map(({ word }) => word).join(' '); };
  assert.equal(at(0), 'Governing myself over and over for an end I value');
  assert.equal(at(1), 'Governing myself for something I value');
  const counts = [0, .25, .5, .75, 1].map((share) => foldShares(line, share).reduce((sum, part) => sum + part, 0));
  counts.slice(1).forEach((count, index) => assert.ok(count < counts[index]));
});

test('the Thinking Room keeps the old definition when a shorter version takes its place', () => {
  const concept: { id: string; name: string; description: string; definitionLengths?: string[] } = { id: 'c', name: 'Discipline', description: 'Governing myself for an end I value' };
  const words = { ...caliperForConcept(concept), at: 3 };
  words.texts[3] = 'Governing myself for something';
  const next = keepLengths({ ...concept, description: words.texts[3] }, words);
  assert.equal(next.description, 'Governing myself for something');
  assert.equal(next.definitionLengths?.[2], concept.description);
  assert.equal(next.definitionLengths?.[3], '');
});
