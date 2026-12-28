import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTIFACT_FIGURES, artifactFigure, figureSeed, growFigure } from '../../src/lib/artifact-figure';
import {
  artifactPublication, artifactShareId, figureNote, previewWithoutServer, privateNote, samePublication, shareableRecords, sharedConnections, shareWithId, sharingChoices,
} from '../../src/lib/artifact-sharing';
import { visitorIntroduction } from '../../src/lib/artifact-editing';
import type { MapRecord } from '../../src/lib/artifact-map-records';
import { artifactRecordKey, type Artifact, type ArtifactLink, type ArtifactNode, type ArtifactRecordType } from '../../src/lib/artifacts';
import { artifactProjection, publication, publicFigure, shareCommand, type Publication, type VisiblePoint } from '../../src/lib/product-sharing';

const KINDS: ArtifactRecordType[] = ['inquiry', 'concept', 'position', 'work', 'practice', 'source', 'annotation', 'concept'];
const node = (type: ArtifactRecordType, id: string, index = 0): ArtifactNode => ({
  record: { type, id, ...(type === 'annotation' ? { annotationSourceId: 'SECRET-parent' } : {}) }, position: { x: 10 + index, y: 20 + index },
});
const keyOf = ({ record }: ArtifactNode) => artifactRecordKey(record);
const link = (id: string, from: ArtifactNode, to: ArtifactNode, explanation = `SECRET-why-${id}`): ArtifactLink => ({ id: `SECRET-link-${id}`, from: keyOf(from), to: keyOf(to), explanation });

/* 24 records of every kind, mixed as they were added. Two may be read. */
const nodes = Array.from({ length: 24 }, (_, index) => node(KINDS[index % KINDS.length], `SECRET-${index}`, index));
nodes[1] = node('concept', 'open-idea', 1);
nodes[3] = node('work', 'open-essay', 3);
const [inquiry, idea, position, essay, practice] = nodes;
const artifact: Artifact = {
  id: 'SECRET-artifact', title: 'What I keep', nodes, dateCreated: '', dateUpdated: '',
  links: [link('a', inquiry, position), link('b', inquiry, practice), link('c', inquiry, idea), link('d', idea, essay)],
  look: { figure: 'ship', ink: 'moss', line: 'organic', frame: 'ring', mainStar: keyOf(inquiry) },
};
const visible = new Set([keyOf(idea), keyOf(essay)]);
const points: VisiblePoint[] = [
  { type: 'concept', id: 'open-idea', key: keyOf(idea), title: 'An idea', summary: 'In short.', x: 11, y: 21, regionId: null },
  { type: 'work', id: 'open-essay', key: keyOf(essay), title: 'An essay', summary: '', x: 13, y: 23, regionId: null },
];
const grant = (more: Partial<Extract<Publication, { kind: 'artifact' }>> = {}) => ({
  kind: 'artifact' as const, artifactId: artifact.id, profileSlug: null, linkIds: artifact.links.map(({ id }) => id),
  records: [{ type: 'concept' as const, id: 'open-idea' }, { type: 'work' as const, id: 'open-essay' }], ...more,
});
const drawn = (shape: ReturnType<typeof growFigure>) => ({
  ...shape, lit: shape.lit.map(({ d, fill }) => ({ d, fill })), stars: shape.stars.map(({ x, y, kind, main }) => `${x} ${y} ${kind} ${main}`).sort(),
});

test('whole mode has every part but no private IDs', () => {
  const figure = publicFigure(artifact, visible, 'whole');
  assert.equal(figure.parts.length, 24);
  assert.doesNotMatch(JSON.stringify(figure), /SECRET/);
  assert.deepEqual(figure.parts.flatMap(({ key }) => key.startsWith('private-') ? [] : [key]).sort(), [...visible].sort());
  // The allowlist, exactly: nothing rides along.
  assert.deepEqual(Object.keys(figure).sort(), ['bold', 'figure', 'frame', 'ink', 'mainKey', 'parts', 'seed']);
  for (const part of figure.parts) assert.deepEqual(Object.keys(part).sort(), ['degree', 'key', 'kind']);
  assert.deepEqual([figure.figure, figure.ink, figure.bold, figure.frame, figure.seed], ['ship', '#9ab98a', true, 'ring', figureSeed(artifact.id)]);
});

test('with nothing private connected, whole mode draws the owner\'s figure', () => {
  for (const figure of ARTIFACT_FIGURES) {
    const mine: Artifact = { ...artifact, links: [], look: { ...artifact.look, figure } };
    const sent = publicFigure(mine, visible, 'whole');
    assert.deepEqual(drawn(growFigure(sent)), drawn(artifactFigure(mine)));
  }
});

/* What a visitor gets, with and without something the owner was not asked about. */
const told = (links: ArtifactLink[], more: Partial<Artifact> = {}, figure: 'whole' | 'public' = 'whole') => artifactProjection(grant({ figure }), { ...artifact, ...more, links }, points);

test('a connection to a private record leaves no trace, whoever the main star is', () => {
  const open = artifact.links[3];
  for (const figure of ['whole', 'public'] as const) {
    for (const mainStar of [undefined, keyOf(inquiry), keyOf(essay)]) {
      const look = { ...artifact.look, mainStar };
      // Even approved by ID, as an old or altered request might have it. The inquiry would have the most by far.
      assert.deepEqual(told(artifact.links, { look }, figure), told([open], { look }, figure));
      assert.deepEqual(told(artifact.links.slice(0, 3), { look }, figure), told([], { look }, figure));
    }
  }
  assert.ok(told(artifact.links).figure!.parts.every(({ key, degree }) => !key.startsWith('private-') || degree === 0));
});

test('a connection added after publishing changes nothing until the link is updated', () => {
  for (const figure of ['whole', 'public'] as const) {
    const later = [...artifact.links, link('later', essay, idea), link('later-too', idea, position)];
    assert.deepEqual(told(later, {}, figure), told(artifact.links, {}, figure));
  }
});

test('the order of what is sent says nothing about the order things were added in', () => {
  const other = node('concept', 'open-another'), everything = [...points, { ...points[0], id: 'open-another', key: keyOf(other) }];
  const all = [...nodes, other], links = [artifact.links[3], link('e', other, essay)];
  const shared = grant({ figure: 'whole', linkIds: links.map(({ id }) => id) });
  for (const look of [artifact.look, undefined]) {
    assert.deepEqual(
      artifactProjection(shared, { ...artifact, look, nodes: [...all].reverse(), links: [...links].reverse() }, [...everything].reverse()),
      artifactProjection(shared, { ...artifact, look, nodes: all, links }, everything));
  }
  assert.equal(publicFigure(artifact, visible, 'whole').parts[0].key, keyOf(idea));
});

test('the owner is told what is left out, and when the visitor\'s figure differs from theirs', () => {
  const told = (mine: Artifact, figure: 'whole' | 'public' = 'whole') => figureNote(mine, artifactProjection(grant({ figure }), mine, points).figure!);
  const left = 'Connections to private records are not shown.', differs = 'The figure can look different from yours.';
  const look = { figure: 'owl' as const, mainStar: keyOf(idea) };
  assert.equal(told({ ...artifact, look }), `${left} ${differs}`);
  assert.equal(told({ ...artifact, nodes: [idea, inquiry], links: [], look }), left);
  assert.equal(told({ ...artifact, nodes: [idea, essay], links: [artifact.links[3]], look }), '');
  // Nothing private is in it, but the parts are sent in another order: only the difference is said.
  const other = node('concept', 'a-first-by-key'), mine: Artifact = { ...artifact, nodes: [idea, other], links: [], look: { figure: 'owl' } };
  const readable = [...points, { ...points[0], id: 'a-first-by-key', key: keyOf(other) }];
  assert.equal(figureNote(mine, artifactProjection(grant({ figure: 'whole' }), mine, readable).figure!), differs);
  assert.equal(told({ ...artifact, look }, 'public'), differs);
});

test('an emptied page does not hint at other records', () => {
  const none = artifactProjection(grant({ figure: 'public' }), artifact, []);
  assert.equal(visitorIntroduction(none.figure!, 0), 'There is nothing to read here at the moment.');
  assert.equal(visitorIntroduction(publicFigure(artifact, visible, 'public'), 2), 'A ship drawn from 2 records of someone’s thinking. Each star is one record. Choose a marked one to read it.');
  assert.equal(visitorIntroduction(publicFigure(artifact, new Set(), 'whole'), 0), 'A ship drawn from 24 records of someone’s thinking. Each star is one record.');
});

test('parts are sent by kind, so the order the kinds were added in is not told', () => {
  const { parts } = publicFigure(artifact, visible, 'whole');
  const runs = parts.filter(({ kind }, index) => kind !== parts[index - 1]?.kind).length;
  assert.equal(runs, 7);
  assert.deepEqual(parts.filter(({ key }) => key.startsWith('private-')).map(({ key }) => key), Array.from({ length: 22 }, (_, index) => `private-${index + 1}`));
  // The same records with the kinds added in another order give the same answer.
  const regrouped: Artifact = { ...artifact, nodes: [...nodes].sort((a, b) => a.record.type.localeCompare(b.record.type)) };
  assert.deepEqual(publicFigure(regrouped, visible, 'whole'), publicFigure(artifact, visible, 'whole'));
});

test('public mode has public parts only, joined only to each other', () => {
  const figure = told(artifact.links, {}, 'public').figure!;
  assert.deepEqual(figure.parts, [{ key: keyOf(idea), kind: 'concept', degree: 1 }, { key: keyOf(essay), kind: 'work', degree: 1 }]);
  assert.doesNotMatch(JSON.stringify(figure), /SECRET|private/);
});

test('public mode takes nothing from private records, not even the figure or ink they suggest', () => {
  const plain: Artifact = { ...artifact, look: undefined, nodes: [node('position', 'SECRET-1'), node('position', 'SECRET-2'), idea], links: [] };
  const alone: Artifact = { ...plain, nodes: [idea] };
  assert.deepEqual(publicFigure(plain, visible, 'public'), publicFigure(alone, visible, 'public'));
  assert.equal(publicFigure(plain, visible, 'whole').figure, 'key');
});

test('a private main star is anonymous in whole mode and left out in public mode', () => {
  const whole = publicFigure(artifact, visible, 'whole');
  assert.match(whole.mainKey!, /^private-\d+$/);
  assert.equal(whole.parts.find(({ key }) => key === whole.mainKey)?.kind, 'inquiry');
  assert.equal(publicFigure(artifact, visible, 'public').mainKey, undefined);
  assert.equal(publicFigure({ ...artifact, look: { mainStar: keyOf(essay) } }, visible, 'public').mainKey, keyOf(essay));
});

test('a private record added later appears only as an anonymous part', () => {
  const small: Artifact = { ...artifact, nodes: [idea, essay], links: [], look: undefined };
  const before = artifactProjection(grant({ figure: 'whole' }), small, points);
  const later = artifactProjection(grant({ figure: 'whole' }), { ...small, nodes: [idea, essay, node('inquiry', 'SECRET-later')] }, points);
  assert.deepEqual(later.records, before.records);
  assert.deepEqual(later.figure?.parts.filter((part) => !before.figure?.parts.some(({ key }) => key === part.key)), [{ key: 'private-1', kind: 'inquiry', degree: 0 }]);
  assert.doesNotMatch(JSON.stringify(later), /SECRET/);
  // Ticked or not, a Concept added later is private until the owner ticks it.
  assert.equal(artifactProjection(grant({ figure: 'public' }), { ...small, nodes: [idea, essay, node('concept', 'SECRET-later')] }, points).figure?.parts.length, 2);
});

test('a publication without a figure setting behaves as public only and stays as it was', () => {
  const old = artifactProjection(grant(), artifact, points);
  assert.equal('figure' in old, false);
  assert.deepEqual(old, {
    kind: 'artifact', title: 'What I keep', records: points,
    links: [{ id: artifact.links[3].id, from: keyOf(idea), to: keyOf(essay), label: '' }],
    viewport: { left: 11, top: 21, right: 13, bottom: 23 },
  });
  assert.equal(publication.safeParse(grant()).success, true);
  assert.equal('figure' in publication.parse(grant()), false);
  for (const figure of ['whole', 'public']) assert.equal(shareCommand.safeParse({ action: 'preview', publication: { ...grant(), figure } }).success, true);
  assert.equal(publication.safeParse({ ...grant(), figure: 'everything' }).success, false);
});

test('the projection sends no private text, ID, connection or place on the old map', () => {
  for (const figure of ['whole', 'public'] as const) {
    const shown = artifactProjection(grant({ figure }), artifact, points);
    assert.doesNotMatch(JSON.stringify(shown), /SECRET/, figure);
    assert.deepEqual(shown.links, [{ id: 'connection-1', from: keyOf(idea), to: keyOf(essay), label: '' }]);
    // A saved place gives away how many records stand around it.
    assert.deepEqual(shown.records.map(({ x, y }) => [x, y]), [[0, 0], [0, 0]]);
    assert.equal(shown.viewport, null);
    assert.deepEqual(shown.records.map(({ title }) => title), ['An idea', 'An essay']);
  }
});

test('an explanation is shown only as it was approved', () => {
  const said = (text: string) => artifactProjection(grant({ figure: 'whole', explanations: [{ id: artifact.links[3].id, text }] }), artifact, points).links[0].label;
  assert.equal(said(artifact.links[3].explanation), artifact.links[3].explanation);
  assert.equal(said('An earlier wording'), '');
});

test('a connection the owner has not shared leaves no trace in public mode', () => {
  const shown = artifactProjection(grant({ figure: 'public', linkIds: [] }), artifact, points);
  assert.deepEqual(shown.links, []);
  assert.deepEqual(shown.figure?.parts.map(({ degree }) => degree), [0, 0]);
});

test('the private note lists each kind and count', () => {
  const parts = (...kinds: ArtifactRecordType[]) => kinds.map((kind, index) => ({ key: `private-${index + 1}`, kind, degree: 0 }));
  assert.equal(privateNote(parts('inquiry', 'inquiry', 'inquiry')), 'Visitors can tell there are 3 private Inquiries, but not what they say.');
  assert.equal(privateNote(parts('annotation')), 'Visitors can tell there is 1 private Annotation, but not what it says.');
  assert.equal(privateNote(parts('position', 'position', 'inquiry', 'practice')), 'Visitors can tell there are 2 private Positions, 1 private Inquiry and 1 private Praxis, but not what they say.');
  assert.equal(privateNote([{ key: keyOf(idea), kind: 'concept', degree: 1 }]), '');
});

const records = new Map<string, MapRecord>([
  [keyOf(idea), { type: 'concept', id: 'open-idea', view: 'concepts', title: 'An idea', text: ' In short. ' }],
  [keyOf(essay), { type: 'work', id: 'open-essay', view: 'writing', title: 'An essay', text: 'All of it', published: true }],
  [keyOf(nodes[7]), { type: 'concept', id: 'SECRET-7', view: 'concepts', title: 'SECRET title' }],
  [keyOf(nodes[11]), { type: 'work', id: 'SECRET-11', view: 'writing', title: 'SECRET draft', published: false }],
  [keyOf(inquiry), { type: 'inquiry', id: 'SECRET-0', view: 'questions', title: 'SECRET question' }],
]);

test('only Concepts and published Works that still exist are offered', () => {
  assert.deepEqual(shareableRecords(artifact, records).map(({ title }) => title), ['An idea', 'An essay', 'SECRET title']);
});

test('what the panel sends always names the figure setting, and holds only what was ticked', () => {
  const ticked = new Set([keyOf(idea), keyOf(essay), keyOf(nodes[11]), keyOf(inquiry)]);
  const said = new Set(artifact.links.map(({ id }) => id));
  const sent = artifactPublication({ artifact, records, ticked, explained: said, figure: 'whole', profileSlug: null });
  assert.equal(publication.safeParse(sent).success, true);
  assert.equal(sent.figure, 'whole');
  assert.deepEqual(sent.records.map(({ id }) => id), ['open-idea', 'open-essay']);
  assert.deepEqual(sent.linkIds, [artifact.links[3].id]);
  assert.deepEqual(sent.explanations, [{ id: artifact.links[3].id, text: artifact.links[3].explanation }]);
  assert.deepEqual(sharedConnections(artifact, new Set([keyOf(idea)])), []);
});

test('an existing link opens with its own choices, and an old one stays public only', () => {
  const old = sharingChoices(grant(), artifact);
  assert.equal(old.figure, 'public');
  assert.deepEqual([...old.ticked], [keyOf(idea), keyOf(essay)]);
  const edited = sharingChoices(grant({ figure: 'whole', explanations: [{ id: artifact.links[3].id, text: 'Before the edit' }] }), artifact);
  assert.deepEqual([edited.figure, edited.explained.size], ['whole', 0]);
  const fresh = sharingChoices(undefined, artifact);
  assert.deepEqual([fresh.figure, fresh.ticked.size, fresh.explained.size], ['whole', 0, 0]);
});

test('a saved link is up to date only when every choice is the same', () => {
  const sent = artifactPublication({ artifact, records, ticked: new Set([keyOf(idea)]), explained: new Set(), figure: 'public', profileSlug: null });
  const { records: chosen, ...rest } = sent;
  assert.equal(samePublication({ records: chosen.map(({ id, type }) => ({ id, type })), ...rest }, sent), true);
  assert.equal(samePublication({ ...sent, figure: 'whole' }, sent), false);
  // An old link has no figure setting, so it can always be updated to one that has.
  assert.equal(samePublication({ ...sent, figure: undefined }, sent), false);
});

test('the demo preview is what the server would send', () => {
  const sent = artifactPublication({ artifact, records, ticked: new Set([keyOf(idea), keyOf(essay)]), explained: new Set(), figure: 'whole', profileSlug: null });
  assert.deepEqual(previewWithoutServer(sent, artifact, records), artifactProjection(sent, artifact, points));
});

test('a share ID is the Artifact\'s own, hashed when it would be too long', () => {
  assert.equal(artifactShareId('agency'), 'artifact-agency');
  const long = 'x'.repeat(192), other = `${'x'.repeat(191)}y`;
  assert.equal(artifactShareId('x'.repeat(191)).length, 200);
  assert.match(artifactShareId(long), /^artifact-[a-f0-9]{64}$/);
  assert.notEqual(artifactShareId(long), artifactShareId(other));
});

test('only the share asked for is used, even from a server that answers with all of them', () => {
  const shares = [{ id: artifactShareId('another') }, { id: artifactShareId('this') }];
  assert.equal(shareWithId(shares, artifactShareId('this')), shares[1]);
  assert.equal(shareWithId(shares, artifactShareId('unshared')), undefined);
  assert.equal(shareWithId([], artifactShareId('this')), undefined);
});
