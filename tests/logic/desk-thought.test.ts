import assert from 'node:assert/strict';
import test from 'node:test';
import { conceptNameFits } from '../../src/lib/concept-name';
import { DESK_QUESTION_LIMIT, deskInquiryQuestion } from '../../src/lib/desk-thought';

test('a raw observation is not an inquiry, but a short question can be confirmed', () => {
  assert.equal(deskInquiryQuestion('Intention has been running through my mind lately.'), '');
  assert.equal(deskInquiryQuestion('Intention was on my mind. What did they mean?'), '');
  assert.equal(deskInquiryQuestion('What is intention?\nHow does it change action?'), '');
  assert.equal(deskInquiryQuestion('What is intention? How does it change action?'), '');
  assert.equal(deskInquiryQuestion('What do I mean by intention'), 'What do I mean by intention?');
  assert.equal(deskInquiryQuestion('What do I mean by intention?'), 'What do I mean by intention?');
  assert.equal(deskInquiryQuestion('How ' + 'a'.repeat(DESK_QUESTION_LIMIT - 4)), '');
});

test('new concept names allow one to five words using the stored name separators', () => {
  assert.equal(conceptNameFits('Intention'), true);
  assert.equal(conceptNameFits(' One two  three four five '), true);
  assert.equal(conceptNameFits('one-two_three four five six'), false);
  assert.equal(conceptNameFits(''), false);
});
