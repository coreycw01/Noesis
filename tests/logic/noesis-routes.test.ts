import assert from 'node:assert/strict';
import test from 'node:test';
import { NOESIS_ICONS, NOESIS_VIEW_ICON_KEYS } from '../../src/lib/noesis-icons';
import { dataRequirementsForNoesisRoute, metadataForNoesisRouteState, NOESIS_LOOP_LABELS, NOESIS_LOOP_STAGES, NOESIS_NAV_SECTIONS, NOESIS_PAGE_BY_VIEW, NOESIS_PAGE_DEFINITIONS, noesisPageTone, pageNeedsData } from '../../src/lib/noesis-page-definitions';

test('workspace utility pages use the chosen accent without changing collection or navigation tones', () => {
  for (const view of ['home', 'profile', 'settings'] as const) {
    assert.equal(noesisPageTone(view, NOESIS_PAGE_BY_VIEW[view].section), 'theme');
  }
  assert.equal(noesisPageTone('concepts', NOESIS_PAGE_BY_VIEW.concepts.section), 'outline');
  assert.equal(noesisPageTone('vault', NOESIS_PAGE_BY_VIEW.vault.section), 'claim');
  // Works sits in Express with Atlas and Evolution. That section held the
  // Review violet ('integrate') when this test was written, which left a Work
  // record blue and the page it lives on violet. The section is blue now; the
  // violet stays with Review.
  assert.equal(noesisPageTone('writing', NOESIS_PAGE_BY_VIEW.writing.section), 'more');
  assert.equal(noesisPageTone('atlas', NOESIS_PAGE_BY_VIEW.atlas.section), 'more');
  assert.equal(noesisPageTone('evolution', NOESIS_PAGE_BY_VIEW.evolution.section), 'more');
  assert.equal(noesisPageTone('context-desk', NOESIS_PAGE_BY_VIEW['context-desk'].section), 'more');
});

test('Today loads its saved commitment visibility without visiting Settings first', () => {
  assert.ok(dataRequirementsForNoesisRoute(parseNoesisRoute('/home')).includes('goalPreferences'));
  assert.ok(!dataRequirementsForNoesisRoute(parseNoesisRoute('/library')).includes('goalPreferences'));
});
import { cruciblePath, forgePath, getNoesisRouteTarget, parseNoesisRoute, pathForNoesisRouteTarget, viewToPath } from '../../src/lib/noesis-routes';

test('Product tool links stay within the signed-in or demo workspace', () => {
  for (const reviewMode of [false, true]) {
    const prefix = reviewMode ? '/demo' : '';
    for (const view of ['artifacts', 'worlds'] as const) {
      const path = viewToPath(view, { reviewMode });
      assert.equal(path, `${prefix}/${view}`);
      assert.deepEqual(parseNoesisRoute(path), { view });
    }
    const position = cruciblePath('position with spaces', reviewMode);
    assert.equal(position, `${prefix}/positions/position%20with%20spaces/crucible`);
    const claimTool = { view: 'vault', focusedPositionId: 'position with spaces', cruciblePositionId: 'position with spaces' };
    assert.deepEqual(parseNoesisRoute(position), claimTool);
    assert.deepEqual(parseNoesisRoute(`${prefix}/exercises/crucible/position%20with%20spaces`), claimTool);
    const concept = forgePath('concept', 'concept with spaces', reviewMode);
    assert.equal(concept, `${prefix}/exercises/forge/concept/concept%20with%20spaces`);
    assert.deepEqual(parseNoesisRoute(concept), { view: 'exercises', forgeSource: { type: 'concept', id: 'concept with spaces' } });
  }
  assert.deepEqual(parseNoesisRoute('/exercises'), { view: 'exercises' });
  assert.equal(NOESIS_PAGE_BY_VIEW.exercises.title, 'Thinking Room');
});

test('commitment detail links round-trip in signed-in and demo workspaces', () => {
  for (const reviewMode of [false, true]) {
    const path = viewToPath('goals', { goalId: 'focus / study', reviewMode });
    assert.equal(path, `${reviewMode ? '/demo' : ''}/goals/focus%20%2F%20study`);
    assert.deepEqual(parseNoesisRoute(path), { view: 'goals', focusedGoalId: 'focus / study' });
    assert.ok(dataRequirementsForNoesisRoute(parseNoesisRoute(path)).includes('goal'));
  }
  assert.deepEqual(parseNoesisRoute('/goals'), { view: 'goals' });
});

test('Praxis keeps the Labs route compatible for existing practice links', () => {
  assert.deepEqual(parseNoesisRoute('/labs'), { view: 'labs', focusedPracticeId: null });
  assert.deepEqual(parseNoesisRoute('/demo/labs'), { view: 'labs', focusedPracticeId: null });
  assert.equal(viewToPath('labs'), '/labs');
  assert.equal(viewToPath('labs', { reviewMode: true }), '/demo/labs');
});

test('Implement is the user-facing stage for lived action; the page is named Practices', () => {
  assert.equal(NOESIS_PAGE_BY_VIEW.labs.section, 'Implement');
  assert.equal(NOESIS_PAGE_BY_VIEW.labs.title, 'Practices');
  assert.equal(NOESIS_PAGE_BY_VIEW.goals.section, 'Implement');
  assert.equal(NOESIS_PAGE_DEFINITIONS.some((page) => ['Test', 'Praxis'].includes(page.section as string)), false);
});

test('the ribbon shows plain thinking steps without changing section keys or routes', () => {
  assert.deepEqual([...NOESIS_NAV_SECTIONS], ['Today', 'Notice', 'Outline', 'Examine', 'Stand', 'Implement', 'Survey', 'More']);
  assert.deepEqual(NOESIS_LOOP_STAGES.map(stage => NOESIS_LOOP_LABELS[stage]), ['Encounter', 'Define', 'Question', 'Claim', 'Enact', 'Express']);
  assert.equal(NOESIS_PAGE_BY_VIEW.library.section, 'Notice');
  assert.equal(NOESIS_PAGE_BY_VIEW.concepts.section, 'Outline');
  assert.equal(NOESIS_PAGE_BY_VIEW.questions.section, 'Examine');
  assert.equal(NOESIS_PAGE_BY_VIEW.vault.section, 'Stand');
  assert.equal(NOESIS_PAGE_BY_VIEW.writing.section, NOESIS_PAGE_BY_VIEW.atlas.section);
  assert.equal(NOESIS_PAGE_BY_VIEW.labs.section, 'Implement');
  assert.equal(NOESIS_PAGE_BY_VIEW.atlas.section, 'Survey');
  assert.equal(NOESIS_PAGE_BY_VIEW.artifacts.section, 'Survey');
  // Express is where thinking is made into something. Evolution is the record
  // of what changed, so it is not one of them.
  assert.equal(NOESIS_PAGE_BY_VIEW.evolution.section, 'More');
  for (const page of NOESIS_PAGE_DEFINITIONS) assert.ok(NOESIS_NAV_SECTIONS.includes(page.section), page.view);
});

test('Context Desk keeps its own lightweight route identity', () => {
  assert.deepEqual(parseNoesisRoute('/context-desk'), { view: 'context-desk' });
  assert.deepEqual(parseNoesisRoute('/demo/context-desk'), { view: 'context-desk' });
  assert.equal(viewToPath('context-desk'), '/context-desk');
  assert.equal(viewToPath('context-desk', { reviewMode: true }), '/demo/context-desk');
});

test('existing practice detail links remain compatible', () => {
  assert.deepEqual(parseNoesisRoute('/practices/practice-1'), {
    view: 'labs',
    focusedPracticeId: 'practice-1',
  });
  assert.equal(viewToPath('labs', { practiceId: 'practice-1' }), '/labs/practice-1');
  assert.deepEqual(parseNoesisRoute('/labs/practice-1'), {
    view: 'labs',
    focusedPracticeId: 'practice-1',
  });
});

test('Praxis, experiments, and individual practices use distinct visual semantics', () => {
  assert.equal(NOESIS_VIEW_ICON_KEYS.labs, 'praxis');
  assert.notEqual(NOESIS_ICONS.praxis, NOESIS_ICONS.lab);
  assert.notEqual(NOESIS_ICONS.praxis, NOESIS_ICONS.practice);
  assert.notEqual(NOESIS_ICONS.lab, NOESIS_ICONS.practice);
});

test('Concepts and Context Desk use distinct, stable visual semantics', () => {
  assert.equal(NOESIS_VIEW_ICON_KEYS.concepts, 'concept');
  assert.equal(NOESIS_VIEW_ICON_KEYS['context-desk'], 'context');
  assert.notEqual(NOESIS_ICONS.concept, NOESIS_ICONS.context);
});

test('Context Desk excludes full Evolution history from its route payload', () => {
  assert.equal(pageNeedsData('context-desk', 'timeline'), false);
  assert.equal(pageNeedsData('context-desk', 'thinkingEvents'), false);
  assert.equal(pageNeedsData('context-desk', 'media'), true);
  assert.equal(pageNeedsData('context-desk', 'aiSettings'), true);
});

test('Source Index owns the sources route', () => {
  assert.deepEqual(parseNoesisRoute('/sources'), { view: 'source-index' });
  assert.deepEqual(parseNoesisRoute('/demo/sources'), { view: 'source-index' });
  assert.equal(viewToPath('source-index'), '/sources');
  assert.equal(viewToPath('source-index', { reviewMode: true }), '/demo/sources');
});

test('direct routes request the records they actually consume', () => {
  assert.equal(pageNeedsData('goals', 'concepts'), true);
  assert.equal(pageNeedsData('writing', 'worksSettings'), true);
  assert.ok(dataRequirementsForNoesisRoute(parseNoesisRoute('/works/essay')).includes('worksSettings'));
  assert.equal(pageNeedsData('evolution', 'thinkingMetrics'), false);
  assert.equal(pageNeedsData('profile', 'thinkingMetrics'), true);
});

test('annotations use URL-backed detail pages with source context', () => {
  assert.deepEqual(parseNoesisRoute('/annotations/source-1/note-2'), {
    view: 'annotations',
    focusedAnnotationSourceId: 'source-1',
    focusedAnnotationId: 'note-2',
  });
  assert.deepEqual(parseNoesisRoute('/demo/annotations/source-1/note-2'), {
    view: 'annotations',
    focusedAnnotationSourceId: 'source-1',
    focusedAnnotationId: 'note-2',
  });
  assert.equal(
    viewToPath('annotations', { annotationSourceId: 'source 1', annotationId: 'note/2' }),
    '/annotations/source%201/note%2F2'
  );
  assert.equal(viewToPath('annotations'), '/annotations');
});

test('encoded annotations retain both ids through routing without exposing them in metadata', () => {
  const path = viewToPath('annotations', { reviewMode: true, annotationSourceId: 'source 1', annotationId: 'note/%2F' });
  const state = parseNoesisRoute(path);
  const target = getNoesisRouteTarget(state);
  assert.deepEqual(target, { type: 'annotation', view: 'annotations', annotationSourceId: 'source 1', id: 'note/%2F' });
  assert.ok(target);
  assert.equal(pathForNoesisRouteTarget(target, { reviewMode: true }), path);
  assert.ok(dataRequirementsForNoesisRoute(state).includes('media'));
  assert.doesNotMatch(String(metadataForNoesisRouteState(state).description), /source 1|note\//);
  assert.equal(getNoesisRouteTarget(parseNoesisRoute('/annotations/source-only')), null);
});

test('record paths safely round-trip reserved characters and malformed links do not throw', () => {
  const workId = 'work 100% #2?';
  assert.equal(parseNoesisRoute(viewToPath('writing', { workId })).focusedWorkId, workId);
  assert.equal(parseNoesisRoute('/works/bad%id').focusedWorkId, 'bad%id');
});
