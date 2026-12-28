import assert from 'node:assert/strict';
import test from 'node:test';
import { AI_CONTEXT_MEMORY_LIMIT, aiContextMemorySize, NOESIS_THINKING_KIND, validAiSelection } from '../../src/lib/contextual-ai';
import { boundedAiContext, buildContextDeskMemory, CONTEXTUAL_AI_LABELS, CONTEXTUAL_AI_POLICIES, CONTEXTUAL_AI_STYLES, CONTEXTUAL_AI_SUGGESTED_PROMPTS, isContextualAiRequestCompatible, parseAiReviewItems, parseAssumptionSuggestions, profileStatementFromSynthesis, serializeAiReviewItems } from '../../src/lib/contextual-ai';
import {
  NOESIS_DETAIL_DATA_REQUIREMENTS,
  NOESIS_PAGE_DATA_REQUIREMENTS,
} from '../../src/lib/noesis-page-definitions';

test('allows each contextual action only on its intended object and scope', () => {
  assert.equal(isContextualAiRequestCompatible({ action: 'summarize_source', targetType: 'source', scope: 'linked_items' }), true);
  assert.equal(isContextualAiRequestCompatible({ action: 'reflect_on_source', targetType: 'source', scope: 'linked_items' }), true);
  assert.equal(isContextualAiRequestCompatible({ action: 'socratic_inquiry_challenge', targetType: 'inquiry', scope: 'linked_items' }), true);
  assert.equal(isContextualAiRequestCompatible({ action: 'compare_selected_positions', targetType: 'position', scope: 'selected_pair' }), true);
  assert.equal(isContextualAiRequestCompatible({ action: 'synthesize_evolution_period', targetType: 'evolution', scope: 'selected_period' }), true);
  assert.equal(isContextualAiRequestCompatible({ action: 'synthesize_profile_philosophy', targetType: 'profile', scope: 'linked_items' }), true);
  assert.equal(isContextualAiRequestCompatible({ action: 'review_selected_context', targetType: 'context_desk', scope: 'linked_items' }), true);
});

test('uses concise review language for selected context', () => {
  assert.equal(CONTEXTUAL_AI_LABELS.review_selected_context, 'Review the context');
});

test('a large first position cannot crowd the second out of the comparison budget', () => {
  const input = boundedAiContext({
    action: 'compare_selected_positions', targetType: 'position', targetId: 'a', scope: 'selected_pair',
    itemMemory: Array(20).fill('a'.repeat(4_000)), linkedMemory: ['Related context'],
    secondaryTarget: { targetType: 'position', targetId: 'b', label: 'Second position', memory: Array(12).fill('b'.repeat(4_000)) },
  });
  assert.equal(input.itemMemory.join('').length, 16_000);
  assert.equal(input.secondaryTarget?.memory.join('').length, 16_000);
  assert.equal(aiContextMemorySize(input), AI_CONTEXT_MEMORY_LIMIT);
  assert.ok(validAiSelection(input));
});

test('Context Desk sends a bounded excerpt for each of twelve selected records', () => {
  const records = Array.from({ length: 12 }, (_, index) => ({
    type: 'source', label: `Source ${index + 1}`, memory: ['A'.repeat(8_000), 'Later notes'],
  }));
  const envelope = boundedAiContext({
    action: 'review_selected_context', targetType: 'context_desk', targetId: 'selection', scope: 'linked_items',
    ...buildContextDeskMemory(records),
  });
  const excerpts = [...envelope.itemMemory, ...envelope.linkedMemory];
  assert.equal(excerpts.length, 12);
  assert.ok(excerpts.every((excerpt, index) => excerpt.startsWith(`Selected source: Source ${index + 1}\n`) && excerpt.length <= 4_000));
  assert.ok(excerpts.reduce((sum, excerpt) => sum + excerpt.length, 0) <= 32_000);
});

test('rejects cross-page or overly broad contextual action combinations', () => {
  assert.equal(isContextualAiRequestCompatible({ action: 'summarize_source', targetType: 'position', scope: 'linked_items' }), false);
  assert.equal(isContextualAiRequestCompatible({ action: 'compare_selected_positions', targetType: 'position', scope: 'linked_items' }), false);
  assert.equal(isContextualAiRequestCompatible({ action: 'synthesize_evolution_period', targetType: 'evolution', scope: 'linked_items' }), false);
  assert.equal(isContextualAiRequestCompatible({ action: 'find_position_assumptions', targetType: 'position', scope: 'current_item' }), false);
});

test('exposes only the approved contextual assistance tools', () => {
  assert.deepEqual(Object.keys(CONTEXTUAL_AI_POLICIES).sort(), [
    'anticipate_work_objections',
    'apply_concept',
    'bridge_breaking_case',
    'bridge_own_question',
    'bridge_parts_that_carry',
    'bridge_suggest_analogy',
    'caliper_boundary_case',
    'caliper_nearby_idea',
    'caliper_own_question',
    'caliper_shorter_definition',
    'chairs_compare_guess',
    'chairs_draft_question',
    'chairs_own_question',
    'chairs_strongest_case',
    'challenge_the_passage',
    'check_work_against_records',
    'clarify_concept_boundaries',
    'clarify_inquiry_question',
    'clarify_my_interpretation',
    'clarify_work_purpose',
    'compare_inquiry_answers',
    'compare_selected_positions',
    'compare_source_perspectives',
    'connect_source_to_my_records',
    'crucible_challenge_reason',
    'crucible_own_question',
    'crucible_rival_explanation',
    'crucible_settling_clues',
    'design_practice_iteration',
    'evaluate_inquiry_evidence',
    'examine_my_reaction',
    'examine_position_exceptions',
    'examine_position_formation',
    'examine_practice_motivation',
    'examine_source_argument',
    'explore_concept_implications',
    'explore_thought_draft',
    'extract_source_claims',
    'find_position_assumptions',
    'find_work_weak_link',
    'fuse_early_warning',
    'fuse_knock_on',
    'fuse_own_question',
    'fuse_plausible_snag',
    'generate_position_counterargument',
    'identify_missing_position_evidence',
    'identify_practice_obstacles',
    'ladder_another_reading',
    'ladder_check_split',
    'ladder_own_question',
    'ladder_what_to_check',
    'loop_another_cause',
    'loop_own_question',
    'loop_what_to_track',
    'loop_where_delay',
    'propose_inquiry_prompts',
    'refine_concept_definition',
    'reflect_on_source',
    'review_selected_context',
    'scale_another_option',
    'scale_own_question',
    'scale_what_it_displaces',
    'scale_whose_costs',
    'sieve_find_comparison',
    'sieve_moving_evidence',
    'sieve_own_question',
    'sieve_show_numbers',
    'socratic_inquiry_challenge',
    'suggest_annotation_effect',
    'summarize_source',
    'synthesize_evolution_period',
    'synthesize_practice_outcome',
    'synthesize_profile_philosophy',
    'test_work_argument',
    'trace_concept_origins',
    'uncover_annotation_implications',
  ]);
  assert.equal('stress_test_position' in CONTEXTUAL_AI_POLICIES, false);
});

test('loads AI settings only on routes that expose contextual assistance', () => {
  for (const view of ['home', 'concepts', 'questions', 'library', 'annotations', 'vault', 'labs', 'evolution', 'profile', 'context-desk'] as const) {
    assert.ok(NOESIS_PAGE_DATA_REQUIREMENTS[view].includes('aiSettings'), `${view} must load AI settings`);
  }

  for (const target of ['concept', 'inquiry', 'source', 'position', 'practice'] as const) {
    assert.ok(NOESIS_DETAIL_DATA_REQUIREMENTS[target].includes('aiSettings'), `${target} details must load AI settings`);
  }

  assert.equal(NOESIS_PAGE_DATA_REQUIREMENTS.atlas.includes('aiSettings'), false);
  assert.equal(NOESIS_PAGE_DATA_REQUIREMENTS.writing.includes('aiSettings'), false);
});

test('parses assumptions into independently reviewable suggestions', () => {
  assert.deepEqual(parseAssumptionSuggestions([
    'ASSUMPTION: Comfort always reduces growth || WHY: The position depends on comfort and growth moving in opposite directions.',
    'ASSUMPTION: Discomfort reliably reveals reality || WHY: Otherwise discomfort would not be a useful corrective.',
  ].join('\n')), [
    { assumption: 'Comfort always reduces growth', reason: 'The position depends on comfort and growth moving in opposite directions.' },
    { assumption: 'Discomfort reliably reveals reality', reason: 'Otherwise discomfort would not be a useful corrective.' },
  ]);
});

test('provides a concise editable question set for every contextual action', () => {
  assert.deepEqual(Object.keys(CONTEXTUAL_AI_SUGGESTED_PROMPTS).sort(), Object.keys(CONTEXTUAL_AI_POLICIES).sort());
  for (const [action, prompts] of Object.entries(CONTEXTUAL_AI_SUGGESTED_PROMPTS)) {
    if (action === 'explore_thought_draft') {
      assert.deepEqual(prompts, [], 'The thought starter sends only the thought, without a separate prompt');
      continue;
    }
    if (/^(crucible|ladder|caliper|chairs|sieve|loop|fuse|bridge|scale)_/.test(action)) {
      assert.deepEqual(prompts, [], 'An instrument shows its own short menu on the board');
      continue;
    }
    assert.ok(prompts.length >= 4 && prompts.length <= 6, `${action} should expose four to six suggested questions`);
    assert.equal(new Set(prompts).size, prompts.length, `${action} prompts should be unique`);
    assert.ok(prompts.every((prompt) => prompt.endsWith('?')), `${action} prompts should read as questions`);
  }
});

test('parses every contextual result into editable review units', () => {
  assert.deepEqual(parseAiReviewItems('extract_source_claims', '- Freedom requires responsibility.\n- Power changes what people notice.'), [
    { title: 'claim 1', content: 'Freedom requires responsibility.' },
    { title: 'claim 2', content: 'Power changes what people notice.' },
  ]);
  assert.deepEqual(parseAiReviewItems('socratic_inquiry_challenge', '## Questions\nWhat would disprove this?\n\n## Next step\nCompare the strongest alternative.'), [
    { title: 'Questions', content: 'What would disprove this?' },
    { title: 'Next step', content: 'Compare the strongest alternative.' },
  ]);
  assert.equal(serializeAiReviewItems('clarify_concept_boundaries', [
    { title: 'Falls outside', content: 'It is not mere preference.' },
    { title: 'Unresolved boundary', content: 'It does not require certainty.' },
  ]), '## Falls outside\nIt is not mere preference.\n\n## Unresolved boundary\nIt does not require certainty.');
});

test('removes Markdown notation from editable context-review items', () => {
  assert.deepEqual(parseAiReviewItems('review_selected_context', [
    '## **Contradiction**',
    '**Confidence** is *higher* than the recorded evidence supports.',
    '- `Position A` has no supporting source.',
    '- __Position B__ has one unresolved assumption.',
  ].join('\n')), [{
    title: 'Contradiction',
    content: [
      'Confidence is higher than the recorded evidence supports.',
      '• Position A has no supporting source.',
      '• Position B has one unresolved assumption.',
    ].join('\n'),
  }]);

  assert.deepEqual(parseAiReviewItems('find_position_assumptions', [
    '- ASSUMPTION: **Discomfort reveals truth** || WHY: *The claim depends on it.*',
  ].join('\n')), [{
    title: 'Assumption 1',
    content: 'Discomfort reveals truth',
    detail: 'The claim depends on it.',
  }]);
});

test('profile synthesis promotes only the reviewed working statement', () => {
  const review = [
    '## Working statement',
    'Human dignity should constrain every pursuit of control.',
    '',
    '## Possible names',
    'Revisable Humanism',
    '',
    '## Tensions',
    'Discipline may conflict with freedom.',
  ].join('\n');

  assert.equal(profileStatementFromSynthesis(review), 'Human dignity should constrain every pursuit of control.');
  assert.equal(profileStatementFromSynthesis('## Possible names\nRevisable Humanism'), undefined);
});

test('interaction styles compose with every mode rather than multiplying them', () => {
  // A style must never become part of the action list: four styles across the
  // mode set would multiply every policy, label, prompt and server entry.
  const styleIds = CONTEXTUAL_AI_STYLES.map((option) => option.id);
  assert.deepEqual(styleIds, ['guide', 'challenge', 'teach', 'collaborate']);
  for (const id of styleIds) {
    assert.equal(Object.hasOwn(CONTEXTUAL_AI_POLICIES, id), false, `${id} must not be an action`);
  }
  for (const option of CONTEXTUAL_AI_STYLES) {
    assert.ok(option.label.length > 0 && option.hint.length > 0);
  }
});

test('every thinking mode names the thinking its collection is for', () => {
  // A mode whose target type has no entry would show a blank eyebrow.
  for (const [action, policy] of Object.entries(CONTEXTUAL_AI_POLICIES)) {
    assert.ok(NOESIS_THINKING_KIND[policy.targetType], `${action} has no thinking kind`);
  }
});
