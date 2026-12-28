import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = 'demo-noesis-rules';
assert.equal(process.env.GCLOUD_PROJECT, projectId);
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9198');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
const app = initializeApp({ projectId });
const db = getFirestore(app);
const auth = getAuth(app);
const port = process.env.NOESIS_PRODUCT_SMOKE_PORT ?? '9103';
assert.match(port, /^\d{4}$/);
const appUrl = `http://127.0.0.1:${port}`;
const suffix = randomUUID().slice(0, 8);
const accounts = [];

async function waitForServer(server) {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (server.exitCode !== null) break;
    try {
      const response = await fetch(`${appUrl}/api/product/artifacts/`, { signal: AbortSignal.timeout(2000) });
      if (response.status === 401) return;
    } catch { /* Next can take a moment to accept connections. */ }
    await delay(250);
  }
  throw new Error('The local product API did not start.');
}

async function account(label) {
  const email = `${label}-${suffix}@example.test`;
  const password = randomUUID();
  const user = await auth.createUser({ email, password, emailVerified: true });
  accounts.push(user.uid);
  const result = await fetch('http://127.0.0.1:9198/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-only', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  assert.equal(result.status, 200);
  return { uid: user.uid, token: (await result.json()).idToken };
}

async function request(path, expected, { token, method = 'GET', input } = {}) {
  const response = await fetch(`${appUrl}/api/${path}`, {
    method, signal: AbortSignal.timeout(30_000),
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(input ? { 'Content-Type': 'application/json' } : {}) },
    body: input ? JSON.stringify(input) : undefined,
  });
  const body = await response.json();
  assert.ok([expected].flat().includes(response.status), `${method} ${path}: ${response.status} ${JSON.stringify(body)}`);
  return { ...body, status: response.status, headers: response.headers };
}

const key = ({ type, id }) => JSON.stringify([type, '', id]);
const concept = (id) => ({ type: 'concept', id });
const work = (id) => ({ type: 'work', id });
const slug = `product-smoke-${suffix}`;

async function publicHtml(path) {
  const response = await fetch(`${appUrl}${path}`, { signal: AbortSignal.timeout(15_000) });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') ?? '', /\bno-store\b/);
  return response.text();
}
/* A shared Artifact figure, read raw as a signed-out visitor gets it: the API's
   answer and the page's HTML with the data inside it. Everything private is
   named SECRET, down to the IDs. */
async function sharedFigures({ owner, outsider, user, put, share, browse }) {
  const secret = /SECRET/;
  const inquiry = { type: 'inquiry', id: 'SECRET-inquiry' }, position = { type: 'position', id: 'SECRET-position' };
  const open = concept('figure-idea'), essay = work('figure-essay'), kept = concept('SECRET-concept');
  await Promise.all([
    user.collection('concepts').doc(open.id).set({ name: 'Open idea', description: 'Open definition.', rationale: 'SECRET rationale' }),
    user.collection('drafts').doc(essay.id).set({ title: 'Open essay', status: 'published', finalContent: '<p>Open words</p>', draftContent: 'SECRET draft' }),
    user.collection('concepts').doc(kept.id).set({ name: 'SECRET concept', description: 'SECRET definition' }),
    user.collection('questions').doc(inquiry.id).set({ text: 'SECRET question', answer: 'SECRET answer' }),
    user.collection('vault').doc(position.id).set({ title: 'SECRET position', statement: 'SECRET statement' }),
    user.collection('media').doc('SECRET-late').set({ title: 'SECRET source' }),
  ]);
  const records = [inquiry, open, position, essay, kept];
  const input = {
    id: 'SECRET-artifact', expectedRevision: null, title: 'A figure to send',
    nodes: records.map((record, index) => ({ record, position: { x: 10 + index * 7, y: 31 } })),
    links: [[open, essay], [open, inquiry], [inquiry, position]].map(([from, to], index) => ({ id: `SECRET-link-${index}`, from: key(from), to: key(to), explanation: `SECRET reason ${index}` })),
    look: { figure: 'key', ink: 'wine', mainStar: key(inquiry), frame: 'ring' },
  };
  await put('artifacts', input);
  const publication = (figure) => ({ kind: 'artifact', artifactId: input.id, profileSlug: null, figure, records: [open, essay], linkIds: input.links.map(({ id }) => id) });
  const id = `artifact-${input.id}`;
  const publish = async (figure, expectedRevision) => {
    const { result: preview } = await share({ action: 'preview', publication: publication(figure) });
    return (await share({ action: 'publish', id, expectedRevision, publication: publication(figure), confirmation: preview.confirmation })).result;
  };
  /* Both ways in, searched as text. */
  const visit = async (token) => {
    const [{ result }, html] = await Promise.all([browse(token), publicHtml(`/share/${token}/`)]);
    assert.doesNotMatch(JSON.stringify(result), secret);
    assert.doesNotMatch(html, secret);
    assert.ok(!html.includes(owner.uid), 'The owner\'s ID reached a visitor.');
    return { result, html };
  };
  const whole = await publish('whole', null);
  let seen = await visit(whole.token);
  assert.equal(seen.result.figure.parts.length, 5);
  assert.match(seen.result.figure.mainKey, /^private-\d+$/);
  assert.equal(seen.result.links.length, 1);
  assert.match(seen.html, /Private records/);
  assert.match(seen.html, /Open idea/);
  assert.match(await publicHtml(`/share/${whole.token}/?record=${encodeURIComponent(key(open))}`), /Open definition\./);

  // Asked for directly, by its real key and by its anonymous one.
  const anonymous = seen.result.figure.parts.map((part) => part.key).filter((part) => part.startsWith('private-'));
  assert.equal(anonymous.length, 3);
  for (const asked of [...[inquiry, position, kept].map(key), ...anonymous]) {
    const { error, code, result } = await browse(whole.token, 404, asked);
    assert.deepEqual([error, code, result], ['This share is unavailable.', 'share_unavailable', undefined]);
    const html = await publicHtml(`/share/${whole.token}/?record=${encodeURIComponent(asked)}`);
    assert.match(html, /Shared view unavailable/);
    // The address the visitor typed may be repeated to them; what it names may not be.
    assert.doesNotMatch(html, /SECRET (concept|definition|question|answer|position|statement|reason)/);
  }

  // Someone else can neither publish, replace nor stop it.
  const other = (body, status) => request('product/sharing/', status, { token: outsider.token, method: 'POST', input: body });
  await other({ action: 'preview', publication: publication('whole') }, 404);
  await other({ action: 'publish', id, publication: publication('whole'), confirmation: '0'.repeat(64), expectedRevision: null }, 404);
  await other({ action: 'publish', id, publication: publication('whole'), confirmation: '0'.repeat(64), expectedRevision: whole.revision }, 409);
  await other({ action: 'revoke', id, expectedRevision: whole.revision }, 200);
  await request('product/sharing/', 401, { method: 'POST', input: { action: 'revoke', id, expectedRevision: whole.revision } });
  assert.deepEqual((await request(`product/sharing/?id=${id}`, 200, { token: outsider.token })).result, []);
  assert.equal((await request(`product/sharing/?id=${id}`, 200, { token: owner.token })).result[0].token, whole.token);
  await request('product/sharing/?id=a%2Fb', 400, { token: owner.token });
  await visit(whole.token);

  // Nothing tells of a connection to a private record, nor of one made since: the answer is the same without and with them.
  assert.ok(seen.result.figure.parts.every((part) => !part.key.startsWith('private-') || part.degree === 0));
  const { links } = input, told = seen.result;
  await put('artifacts', { ...input, expectedRevision: 1, links: links.slice(0, 1) });
  assert.deepEqual((await visit(whole.token)).result, told);
  await put('artifacts', { ...input, expectedRevision: 2, links: [...links, { id: 'SECRET-link-later', from: key(essay), to: key(kept), explanation: 'SECRET later' }] });
  assert.deepEqual((await visit(whole.token)).result, told);

  // A private record added later is one more anonymous part.
  await put('artifacts', { ...input, expectedRevision: 3, nodes: [...input.nodes, { record: { type: 'source', id: 'SECRET-late' }, position: { x: 80, y: 80 } }] });
  seen = await visit(whole.token);
  assert.equal(seen.result.figure.parts.length, 6);

  // Taken back by the owner, a record that could be read becomes a private part.
  await share({ action: 'hide', record: open, hidden: true });
  seen = await visit(whole.token);
  assert.deepEqual([seen.result.records.map((record) => record.id), seen.result.figure.parts.length, seen.result.links], [[essay.id], 6, []]);
  assert.doesNotMatch(seen.html + JSON.stringify(seen.result), /Open idea|Open definition|figure-idea/);
  await browse(whole.token, 404, key(open));
  await user.collection('drafts').doc(essay.id).update({ status: 'drafting' });
  seen = await visit(whole.token);
  assert.deepEqual([seen.result.records, seen.result.figure.parts.length], [[], 6]);
  assert.doesNotMatch(seen.html + JSON.stringify(seen.result), /Open essay|figure-essay/);
  await share({ action: 'hide', record: open, hidden: false });
  await user.collection('drafts').doc(essay.id).update({ status: 'published' });

  // Public records only: no sign that there are others.
  const only = await publish('public', whole.revision);
  assert.equal(only.token, whole.token);
  seen = await visit(only.token);
  assert.deepEqual(seen.result.figure.parts, [{ key: key(open), kind: 'concept', degree: 1 }, { key: key(essay), kind: 'work', degree: 1 }]);
  assert.equal(seen.result.figure.mainKey, undefined);
  assert.doesNotMatch(seen.html + JSON.stringify(seen.result), /private-\d|private (record|concept|inquir|position)/i);

  // With everything in it taken back, the page says so without a hint of other records.
  for (const record of [open, essay]) await share({ action: 'hide', record, hidden: true });
  seen = await visit(only.token);
  assert.deepEqual(seen.result.figure.parts, []);
  assert.match(seen.html, /There is nothing to read here at the moment\./);
  for (const record of [open, essay]) await share({ action: 'hide', record, hidden: false });

  // A link stored before figures were shared still opens on the old map.
  const { figure: _absent, ...before } = publication('public');
  await user.collection('productShares').doc(id).update({ publication: before });
  const { result: old } = await browse(only.token);
  assert.equal(old.figure, undefined);
  assert.deepEqual(old.records.map(({ x, y }) => [x, y]), [[17, 31], [31, 31]]);
  assert.match(await publicHtml(`/share/${only.token}/`), /Scrollable map of published records/);

  await share({ action: 'revoke', id, expectedRevision: only.revision });
  await browse(only.token, 404);
  await browse(only.token, 404, key(open));
  assert.match(await publicHtml(`/share/${only.token}/`), /Shared view unavailable/);
}

const server = process.argv.includes('--serve') ? spawn(process.execPath, [resolve('node_modules/next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', port], {
  env: { ...process.env, NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId, NOESIS_REQUIRE_APP_CHECK: 'false' }, stdio: 'inherit',
}) : undefined;
const serverClosed = server ? once(server, 'close') : undefined;

try {
  if (server) await waitForServer(server);
  const owner = await account('product-owner');
  const outsider = await account('product-outsider');
  const user = db.collection('users').doc(owner.uid);
  const put = (area, input, status = 200, token = owner.token) => request(`product/${area}/`, status, { token, method: 'PUT', input });
  const get = (area, id, status = 200, token = owner.token) => request(`product/${area}/?id=${id}`, status, { token });
  const share = (input, status = 200) => request('product/sharing/', status, { token: owner.token, method: 'POST', input });
  const browse = (token, status = 200, record) => request(`public/product/?token=${token}${record ? `&record=${encodeURIComponent(record)}` : ''}`, status);
  const publish = async (id, publication) => {
    const { result: preview } = await share({ action: 'preview', publication });
    const { result: grant } = await share({ action: 'publish', id, expectedRevision: null, publication, confirmation: preview.confirmation });
    assert.deepEqual((await browse(grant.token)).result, preview.projection);
    return grant;
  };
  const now = new Date().toISOString();
  await Promise.all([
    user.collection('concepts').doc('identity').set({ id: 'identity', name: 'Identity', description: 'A definition for the showcase.', rationale: 'private-note' }),
    user.collection('concepts').doc('attention').set({ id: 'attention', name: 'Attention' }),
    user.collection('concepts').doc('unselected').set({ name: 'Unselected' }),
    user.collection('drafts').doc('essay').set({ title: 'Essay', status: 'published', finalContent: '<p>Published excerpt</p><img src="https://example.test/private">', draftContent: 'draft-only', storagePath: 'private-file' }),
    user.collection('practices').doc('habit').set({ title: 'Habit', hypothesis: 'A plan improves follow-through.' }),
    user.collection('vault').doc('claim').set({ id: 'claim', title: 'An initial claim', statement: 'Practice alone shapes identity.', confidence: 70, dateUpdated: now }),
    user.collection('links').doc('chosen').set({ fromType: 'concept', fromId: 'identity', toType: 'work', toId: 'essay', type: 'supports', acceptedByUser: true, note: 'private rationale' }),
    user.collection('links').doc('unapproved').set({ fromType: 'concept', fromId: 'identity', toType: 'work', toId: 'essay', type: 'supports', acceptedByUser: false }),
    user.collection('profile').doc('main').set({ philosophyStatement: 'Original profile' }),
    db.collection('publicProfiles').doc(slug).set({ enabled: true, ownerId: owner.uid, concepts: [{ id: 'identity', name: 'Identity' }], works: [] }),
  ]);

  await request('product/artifacts/', 401);
  const artifactInput = {
    id: 'agency', expectedRevision: null, title: 'Agency', praxisIds: ['habit'],
    nodes: [{ record: concept('identity'), position: { x: 15, y: 20 } }, { record: work('essay'), position: { x: 65, y: 45 } }],
    links: [{ id: 'authored', from: key(concept('identity')), to: key(work('essay')), explanation: 'A private rationale in the Artifact.' }],
  };
  assert.equal((await put('artifacts', artifactInput)).result.recordRevision, 1);
  await put('artifacts', artifactInput, 409);
  await get('artifacts', 'agency', 404, outsider.token);
  assert.deepEqual((await get('artifacts', 'agency')).result.praxisIds, ['habit']);
  const conceptSession = { id: 'definition', expectedRevision: null, source: concept('identity'), answers: ['', '', ''], complete: false };
  assert.equal((await put('thoughtgames', conceptSession)).result.anchor.title, 'Identity');
  await put('thoughtgames', conceptSession, 404, outsider.token);

  const crucible = {
    id: 'first', expectedRevision: null, positionId: 'claim', assumptions: '', support: '', challenge: 'Narrative can also motivate practice.',
    reconsideration: '', revision: 'Practice and narrative can both shape identity.', outcome: 'draft',
  };
  const first = await put('crucible', crucible);
  assert.equal(first.result.originalStatement, 'Practice alone shapes identity.');
  assert.equal((await get('crucible', 'first')).result.sourceState, 'current');
  const sessions = await request('product/crucible/?positionId=claim', 200, { token: owner.token });
  assert.deepEqual(sessions.result.records.map(({ id }) => id), ['first']);
  const apply = { ...crucible, expectedRevision: 1, outcome: 'applied', previewedRevision: crucible.revision };
  await put('crucible', { ...apply, previewedRevision: '' }, 400);
  const outcomes = await Promise.all([put('crucible', apply, [200, 409]), put('crucible', apply, [200, 409])]);
  assert.deepEqual(outcomes.map(({ status }) => status).sort(), [200, 409]);
  await put('crucible', apply, 409);
  assert.equal((await user.collection('vault').doc('claim').get()).get('statement'), crucible.revision);
  assert.equal((await user.collection('positionVersions').get()).size, 1);
  assert.equal((await user.collection('thinkingEvents').get()).size, 1);

  await put('echoes', { id: 'then', expectedRevision: null, eventId: 'crucible-first', reflection: 'I see this differently now.' });
  assert.equal((await get('echoes', 'then')).result.eventId, 'crucible-first');
  const capsule = { id: 'future', expectedRevision: null, title: 'Check in', body: 'Did it change?', revisitDate: '2099-12-01', timeZone: 'America/New_York' };
  assert.equal((await put('capsules', capsule)).result.ready, false);
  await get('capsules', capsule.id, 404, outsider.token);
  assert.equal((await put('worlds', { id: 'decision', expectedRevision: null, action: 'ask-for-disclosure', rationale: 'Allow one conversation first.' })).result.scenarioId, 'honesty-and-loyalty');

  await put('mirror', { id: 'pattern', expectedRevision: null, title: 'Pattern', body: 'I act before explaining.', references: [concept('identity')] });
  const { result: proposal } = await request('product/profile/', 200, { token: owner.token, method: 'POST', input: { reflectionId: 'pattern', field: 'philosophyStatement', proposedValue: 'A considered statement.', rationale: 'The pattern repeats.' } });
  assert.equal((await user.collection('profile').doc('main').get()).get('philosophyStatement'), 'Original profile');
  const decision = { proposalId: proposal.id, decision: 'approved', approvedProposalHash: proposal.proposalHash };
  await request('product/profile/', 404, { token: outsider.token, method: 'PATCH', input: decision });
  await request('product/profile/', 200, { token: owner.token, method: 'PATCH', input: decision });
  assert.equal((await user.collection('profile').doc('main').get()).get('philosophyStatement'), 'A considered statement.');
  assert.equal((await user.collection('profileRevisions').get()).size, 1);

  const atlas = await publish('atlas', {
    kind: 'atlas', profileSlug: slug, title: 'Atlas', linkIds: ['chosen', 'unapproved'], points: [
      { ...concept('identity'), regionId: 'a', x: 10, y: 20 }, { ...work('essay'), regionId: 'a', x: 20, y: 40 },
      { ...concept('attention'), regionId: 'b', x: 85, y: 65 },
    ],
  });
  const region = await publish('region', { kind: 'region', atlasId: atlas.id, regionId: 'a', title: 'Region A', records: [concept('identity'), work('essay'), concept('attention'), concept('unselected')], linkIds: ['chosen', 'unapproved'] });
  const artifact = await publish('artifact', { kind: 'artifact', profileSlug: slug, artifactId: 'agency', records: [concept('identity'), work('essay')], linkIds: ['authored'] });
  assert.equal((await browse(artifact.token)).result.links[0].label, '');
  const explanation = artifactInput.links[0].explanation;
  const annotated = { ...artifact.publication, explanations: [{ id: 'authored', text: explanation }] };
  const { result: approved } = await share({ action: 'preview', publication: annotated });
  assert.equal(approved.projection.links[0].label, explanation);
  const { result: artifactWithExplanation } = await share({ action: 'publish', id: artifact.id, expectedRevision: artifact.revision, publication: annotated, confirmation: approved.confirmation });
  await put('artifacts', { ...artifactInput, expectedRevision: 1, links: [{ ...artifactInput.links[0], explanation: 'Edited in private' }] });
  assert.equal((await browse(artifact.token)).result.links[0].label, '');
  const visitor = await browse(region.token);
  assert.deepEqual(visitor.result.records.map(({ id }) => id), ['identity', 'essay']);
  assert.deepEqual(visitor.result.viewport, { left: 10, top: 20, right: 20, bottom: 40 });
  assert.equal(visitor.result.links.length, 1);
  assert.match(visitor.headers.get('cache-control'), /no-store/);
  assert.equal(visitor.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.doesNotMatch(JSON.stringify(visitor.result), /private-note|private rationale|Unselected/);
  await browse(region.token, 404, key(concept('attention')));
  assert.equal((await browse(region.token, 200, key(work('essay')))).result.contentHtml, '<p>Published excerpt</p>');
  const listing = (await request(`public/product/?profile=${slug}`, 200)).result;
  assert.deepEqual(listing.map(({ kind }) => kind).sort(), ['artifact', 'atlas']);
  const profileHtml = await publicHtml(`/p/${slug}/`);
  assert.match(profileHtml, />Atlas<\/h2>/);
  assert.match(profileHtml, />Artifacts<\/h2>/);
  assert.ok(profileHtml.includes(`/share/${atlas.token}/`) && profileHtml.includes(`/share/${artifact.token}/`));
  assert.ok(!profileHtml.includes(region.token), 'Unlisted region link appeared on the public profile.');
  const regionHtml = await publicHtml(`/share/${region.token}/`);
  assert.match(regionHtml, /Scrollable map of published records/);
  assert.doesNotMatch(regionHtml, /Attention|Unselected|private rationale/);
  assert.match(await publicHtml(`/share/${region.token}/?record=${encodeURIComponent(key(work('essay')))}`), /Published excerpt/);
  assert.match(await publicHtml(`/share/${region.token}/?record=${encodeURIComponent(key(concept('attention')))}`), /Shared view unavailable/);
  await user.collection('drafts').doc('essay').update({ status: 'drafting' });
  await browse(artifact.token, 404, key(work('essay')));
  assert.equal((await browse(region.token)).result.links.length, 0);
  await share({ action: 'hide', record: concept('identity'), hidden: true });
  assert.deepEqual((await browse(region.token)).result.records, []);
  assert.deepEqual((await db.collection('publicProfiles').doc(slug).get()).get('concepts'), []);
  await share({ action: 'revoke', id: atlas.id, expectedRevision: atlas.revision });
  await browse(atlas.token, 404);
  await browse(region.token, 404);
  assert.match(await publicHtml(`/share/${region.token}/`), /Shared view unavailable/);
  await share({ action: 'revoke', id: artifact.id, expectedRevision: artifactWithExplanation.revision });
  await browse(artifact.token, 404);
  await sharedFigures({ owner, outsider, user, put, share, browse });
  for (const { token, method, values } of [
    { token: outsider.token, method: 'GET', values: ['users', owner.uid, 'artifacts', 'agency'] },
    { token: owner.token, method: 'PATCH', values: ['users', owner.uid, 'artifacts', 'agency'] },
    { method: 'GET', values: ['productShareLinks', region.token] },
  ]) {
    const resource = values.join('/');
    const response = await fetch(`http://127.0.0.1:8080/v1/projects/${projectId}/databases/(default)/documents/${resource}`, {
      method, headers: token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : {},
      body: method === 'PATCH' ? JSON.stringify({ fields: { title: { stringValue: 'Unauthorized' } } }) : undefined,
    });
    assert.equal(response.status, 403);
  }
  console.log('Product backend smoke passed for authenticated persistence, profile approval, scoped visitor data, shared figures, and revocation.');
} finally {
  try {
    for (const uid of accounts) {
      const tokens = await db.collection('productShareLinks').where('ownerId', '==', uid).get();
      await Promise.all(tokens.docs.map((reference) => reference.ref.delete()));
      await db.recursiveDelete(db.collection('users').doc(uid));
      await auth.deleteUser(uid);
    }
    await db.collection('publicProfiles').doc(slug).delete();
    await deleteApp(app);
  } finally {
    if (server) {
      server.kill();
      await serverClosed;
    }
  }
}
