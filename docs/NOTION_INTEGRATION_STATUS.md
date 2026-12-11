# Noesis ↔ Notion Integration — Implementation Status

**Date:** December 7, 2026 (live sync and inbound import verified)
**Companion to:** `docs/NOTION_INTEGRATION_AUDIT.md` (step 1 architecture audit)

Per spec §13: nothing below is reported as working unless it was actually run.
Where something is built but unverified, it says so.

---

## 1. Decisions taken

| Question | Decision |
|---|---|
| Server access to workspace data (audit §4.1) | **Admin SDK server reads.** `src/lib/server/notion/workspace-data.ts` is the first server-side reader of `/users/{uid}/…`; every read is scoped to the authenticated uid's own subtree. |
| Source of Evolution (audit §4.2) | **`positionVersions` + approved profile revisions.** Not `timeline`, not `thinkingEvents`. |
| Notion client | Hand-written against `undici`/global fetch. No SDK dependency added. |

## 2. Verified against the live API

These were confirmed by calling `api.notion.com`, not recalled:

- Supported `Notion-Version` values end at **`2026-12-01`** (the API returns the
  full list when sent a bad version). That is the default in `resource-ids.ts`.
- `GET /v1/data_sources/{id}` for a schema; `POST /v1/data_sources/{id}/query`
  for rows. The query path reports the object as `data_source`, confirming the
  spec's IDs are data-source IDs and not database IDs.
- Page creation takes `parent: { data_source_id }`.
- Property shapes: `title`/`rich_text` arrays, `number|null`, `url|null`,
  `select: {name}|null`, `date: {start, end?}|null`.
- Pagination: `start_cursor` / `page_size` (max 100) in the POST body;
  `results` / `has_more` / `next_cursor` in the response.
- Rate limits: 429 with `Retry-After`; ~3 requests/second for data-source
  queries; 180/min per connection on non-enterprise plans.
- Size limits: 2000 characters per rich-text item, 100 items per array, 2000
  per URL, 500KB and 1000 blocks per request.
- Error contract, including **503 on a write**, where the change may already
  have been saved and `additional_data.retry_guidance` says to read the object
  rather than repeat the write.

### Live connection test

`npx tsx scripts/notion-connection-check.ts`, run against the real workspace
after the share was granted:

```
Integration : Noesis
Workspace   : Corey Williams's Space [c92715ba-27de-814f-97db-00039906392e]
OK     concepts   42e715ba-27de-818f-9e7a-000bfc9d7c63
OK     inquiries  42e715ba-27de-81e6-8c19-000b29bc21f9
OK     positions  42e715ba-27de-8182-9ead-000bc9a609ef
OK     practices  42e715ba-27de-8116-aefa-000b8f1d166e
OK     evolution  42e715ba-27de-81cf-ab5c-000b38a11635
OK     attention  42e715ba-27de-81cd-ba11-000bf822ba5b

Connection OK: every database is reachable and matches the expected schema.
```

### Live sync test

`npx tsx scripts/notion-live-sync-check.ts` drives the real `syncCollection`
against `api.notion.com`, then trashes the page it created:

```
PASS  test 2a · a new record creates exactly one page
PASS  test 2b · a second pass adopts nothing new and writes nothing
PASS  test 3 · the push is not read back as a Notion-side change
PASS  tenancy · the row carries the workspace identifier it was written with
PASS  test 11 · the quotation survives the round trip byte for byte
PASS  no conflict was raised for a record only Noesis changed
PASS  cleanup · the test page was archived
```

Found by this run: `updatePage` advertised `archived` on the request body,
which API version 2026-12-01 refuses ("body.archived should be not present").
The field is `in_trash` on a write, while a read still returns `archived`, so
`NotionPage` keeps accepting both. The sync engine never deletes, so no
production path was affected.

## 3. What was built

```
src/lib/notion/                    pure, testable, no network or Firestore
  types.ts            collections, stages, link and review record shapes
  properties.ts       property construction/reading, size limits, verbatim split
  payload.ts          request bodies and read-back
  mapping.ts          record → Notion fields, content hashing
  maturity.ts         per-collection development criteria (§6)
  comparison.ts       relationship classification (§7)
  attention.ts        review items, dedupe keys, defer/dismiss (§8)
  sync-decision.ts    push / pull / conflict / none
  profile-proposal.ts proposal shape, version hashing, approval validation (§5)

src/lib/server/notion/
  resource-ids.ts     data source IDs, API version, app origin (no secrets)
  config.ts           token access — the only server-only module that reads it
  client.ts           HTTP: retries, rate limits, pagination, error mapping
  resources.ts        schema validation + read-only connection test
  workspace-data.ts   admin-SDK reads, record mapping, link persistence
  sync.ts             the sync engine
  attention-store.ts  Attention Center persistence and decisions
  profile-gateway.ts  the protected commit — the only writer of the profile
  profile-store.ts    Firestore binding for the gateway

src/app/api/notion/
  connection/  GET    read-only connection and schema test
  sync/        POST   run a sync pass
  review/      GET/PATCH   Attention Center
  profile/     GET/POST/PATCH  proposals and the approval gateway

scripts/notion-connection-check.ts  terminal connection check
```

### Firestore additions

New collections, all **server-write-only** (`firestore.rules`):

```
/users/{uid}/attention/{itemId}            Attention Center items
/users/{uid}/notionLinks/{linkId}          record ↔ page mapping and sync state
/users/{uid}/profileProposals/{id}         proposed profile changes
/users/{uid}/profileRevisions/{id}         approved revision history
/users/{uid}/settings/notionSync           connection status
```

The browser can read them and nothing more. A browser that could rewrite a
link's synced hashes could make the next sync overwrite the side it had not
seen; a browser that could write a proposal could also mark one approved, which
would make the gateway's checks decoration rather than enforcement. Schema
version bumped to 6.

### Where profile protection is actually enforced

1. The profile is not a member of `NotionCollection`, so the sync engine, which
   iterates that union, cannot reach it even by mistake.
2. `commitApprovedProposal` is the only writer. In one transaction it re-reads
   the live profile, rejects a **stale** approval (the profile moved), a
   **modified** one (the stored proposal no longer hashes to what was approved),
   and a **replayed** one (already decided) — then writes exactly one field and
   its Evolution record together.
3. Rejection and deferral never read or write the profile at all.
4. No AI module is given any of these functions.

Stated precisely: the account owner can still edit their own profile directly,
and should be able to. What this prevents is a change arriving without a
matching approval.

## 4. Tests

35 new tests, all passing, inside the existing `npm run test:logic` suite
(491 tests total, 0 failures). `npm run typecheck` and `npm run lint` are clean
(lint: 0 errors; the 26 warnings are pre-existing and in unrelated files).

```
tests/logic/notion-profile-gateway.test.ts   9
tests/logic/notion-sync-decision.test.ts     8
tests/logic/notion-attention.test.ts        10
tests/logic/notion-client.test.ts           11
tests/logic/notion-sync.test.ts              6
```

## 5. Acceptance tests (spec §12)

| # | Test | Status |
|---|---|---|
| 1 | Existing Notion resources retrievable | **Verified live.** All six databases retrieved through Noesis's own token and schema-validated. |
| 2 | A concept synchronizes without duplication | **Verified live.** One page created, and a second pass over unchanged data wrote nothing. Adoption of an existing row is verified in test. |
| 3 | An authorized Notion edit can be retrieved | **Verified live** for the marker that makes detection possible: the `last_edited_time` recorded by a push matches what Notion reports, so a push is not misread as a Notion edit. A human edit in Notion has not yet been made and pulled. |
| 4 | A completed inquiry creates a review candidate | **Verified in test** for the maturity path. Wiring from a live inquiry not yet run. |
| 5 | A contradiction creates a source-linked high-priority review | **Verified in test** for classification, priority and the source/comparison links. The AI comparison pass that produces the input is **not yet built** — see §6. |
| 6 | A temporary experiment does not alter the profile | **Structurally guaranteed** — the profile is outside the synced collections. No end-to-end run. |
| 7 | Rejecting or deferring leaves the profile unchanged | **Verified in test.** |
| 8 | Approving an exact proposal commits only that revision and records Evolution | **Verified in test.** |
| 9 | An AI agent cannot bypass the approval gateway | **Verified in test** for stale, modified and replayed approvals, plus rules denying client writes. |
| 10 | Concurrent changes and API failures cause no silent data loss | **Verified in test** — both-sides change becomes a conflict with no write; a 503 write is never repeated; one failing record does not abort the pass. |
| 11 | Original user quotations remain unchanged | **Verified live** — a quotation with doubled spaces, an em dash, curly and straight quotes, a blank line and leading indentation came back byte for byte. Splitting at the 2000-character limit is verified in test. |
| 12 | Credentials never in browser responses or source control | **Verified** — token read in one `server-only` module, no `NEXT_PUBLIC_` prefix, never in a response body, and a test asserts it never appears in a thrown error. |

## 6. Tenancy

The connection is a **single internal integration token pointing at one Notion
workspace**, and the data source IDs are fixed. `requireApiUser` establishes
only that *some* verified account is calling, so without a further check every
signed-in user's sync would have written their concepts and positions into the
token owner's Notion databases. That was a real cross-account leak and is now
closed:

- `NOTION_OWNER_UID` names the one account the connection belongs to.
  `requireNotionOwner` runs on all four routes immediately after
  authentication. It **fails closed**: unset means nobody can use the
  integration, and an empty value is not a wildcard.
- The duplicate lookup filters on `Workspace ID` as well as `Noesis ID`, and
  re-checks both on the way back in, so a record can never adopt a page
  belonging to another workspace even if document IDs coincide.

Firestore reads were already uid-scoped, so no user's records were ever read
into another user's; the exposure was on the Notion side only.

This keeps spec §10's groundwork intact — every record carries a workspace
identifier and each data source can be overridden per environment — without
building the multi-workspace UI, which §10 says not to do unless separately
authorized. Per-user connections need OAuth rather than an internal token; until
then the integration is deliberately one account's.

## 6a. Inbound import (Notion → Noesis)

Synchronization ran one way. `syncCollection` iterates records read from
Firestore, and the only Notion read was a duplicate check filtered to a Noesis
ID the app already held, so a row **created** in Notion was never enumerated at
all. It was not broken; it did not exist.

What now exists:

```
src/lib/notion/import-decision.ts      pure: what an import would create
src/lib/server/notion/import.ts        discovery and the approved commit
scripts/notion-live-import-check.ts    live verification
```

- **Discovery** (`readUnidentifiedRows`, `discoverImportCandidates`) finds rows
  whose `Noesis ID` is empty and raises one Attention Center item of the new
  `Import` kind per row. It writes nothing to Firestore records and nothing to
  Notion. It runs as part of a sync pass (`discover`, on by default).
- **Approval is the gate.** A row in Notion is a request: anything with write
  access to the database can create one. `commitApprovedImport` runs only from
  `PATCH /api/notion/review` when the user approves an `Import` item.
- **Identity assignment** is what makes the round trip safe. The commit creates
  the Firestore record, stores the link, then writes the new Noesis ID and
  Workspace ID back into the row — which turns it into an ordinary linked
  record that the existing duplicate check finds on every later pass. Firestore
  is written first on purpose: if the write-back fails, the link already exists,
  so the next pass finds the page rather than creating a second one.
- **Only the two identifiers are written back.** Writing the full mapped record
  would blank the row's `User words`, because import puts the user's text into
  an investigation note while `mapInquiry` derives `User words` from other
  fields. The link still stores the hash of what Noesis would push, so the next
  pass sees no change on either side and leaves both alone.
- **Only inquiries import.** The other collections hold structure a Notion row
  does not carry (a position's evidence and challenge lists, an evolution
  entry's version chain); importing one would mean inventing it.
- A **Candidate Answers** database was added, related to Inquiries, with
  Statement, Confidence, Support, Objection and Consequence — matching the
  `candidateAnswers` fields Noesis already stores. Before it, an assistant had
  to flatten several answers into one prose property, which no import could
  take apart again.
- An imported row never arrives answered: Notion `Reviewed` maps to
  `comparing_answers`, not `answered`. An assistant marking a row reviewed is
  not the user concluding an inquiry.

### Live import test

`npx tsx scripts/notion-live-import-check.ts --commit`, against the real row
created from ChatGPT:

```
PASS  a row created in Notion is found at all — 1 unidentified row
PASS  the row produces a pending Import review item, not an import
PASS  discovery raises one Attention Center item per row
PASS  a second pass raises nothing new
PASS  discovery created no Noesis record — approval is the gate
PASS  the Notion row still carries no Noesis ID after discovery
PASS  approval imports the row
PASS  the inquiry exists in Noesis with the question text
PASS  the candidate answers came across as structured records — 3 of 3
PASS  the user's own words survived verbatim — "I like all three."
PASS  a link was stored joining the record to the page
PASS  the Notion row now carries its Noesis ID
PASS  approving twice does not create a second record
PASS  still exactly one Noesis record for this row
```

Firestore is simulated in that script — this container has no Google Cloud
credentials — while every Notion call is real. The identifiers it wrote into the
live row were cleared afterwards, since the record it created existed only in
the script's memory.

### A defect this found, affecting the outbound path too

Under API version 2026-12-01, `POST /v1/data_sources/{id}/query` returns **only
the title property**. Every other property is absent from the response; the
filter still runs server-side on the real values.

`findExistingPage` re-checked `Noesis ID` and `Workspace ID` on query rows, so
against live Notion it was comparing `undefined` and reporting no match for a
page that existed — meaning a record whose link had been lost would get a
**second page** rather than adopting its own. That is the duplicate-prevention
guarantee of acceptance test 2, and it passed in test only because the fake
Notion returned properties a query does not return. Both the fake and the code
are fixed: identity is now re-checked on a retrieved page, and a regression test
asserts the retrieve happens.

## 7. Not yet built

- **The AI comparison pass (§7, §9).** `comparison.ts` defines the
  relationships, priorities and the side-by-side presentation, and
  `attention.ts` turns a result into a review item. What does not exist is the
  module that takes new Noesis content plus the connected workspace and
  *produces* those `ComparisonResult` values through the Gemini provider, with
  structured output and validation. That is the next substantial piece.
- **Pull of an edit to a record that already exists.** Importing a *new* row is
  built and verified (§6a). What is still missing is applying a Notion-side
  **edit** to an already-linked record: that is detected and raised as a review
  item, but approving it does not write the change into Noesis.
- **UI.** No workspace surface yet for the Attention Center queue, sync status,
  or the profile proposal discussion. All of it is API-only today.
- **Rules tests.** `tests/emulator/firebase-rules.test.ts` has no cases for the
  new collections; `npm run test:rules` needs the Firebase emulator, which is
  not installed in this environment.

## 8. Remaining setup

**Update, December 8 2026.** Two of the four steps below are now done, and one
rested on a misreading of App Hosting's configuration model.

`npx tsx scripts/notion-connection-check.ts` was re-run against the live
workspace:

```
Integration : Noesis
Workspace   : Corey Williams's Space [c92715ba-27de-814f-97db-00039906392e]

OK     concepts   42e715ba-27de-818f-9e7a-000bfc9d7c63
OK     inquiries  42e715ba-27de-81e6-8c19-000b29bc21f9
         extra (ignored): Candidate answers
OK     positions  42e715ba-27de-8182-9ead-000bc9a609ef
OK     practices  42e715ba-27de-8116-aefa-000b8f1d166e
OK     evolution  42e715ba-27de-81cf-ab5c-000b38a11635
OK     attention  42e715ba-27de-81cd-ba11-000bf822ba5b

Connection OK: every database is reachable and matches the expected schema.
```

So the share **is** done and all six schemas match. `NOTION_OWNER_UID` is also
set on the backend: `/api/notion/connection` calls `requireNotionOwner` before
it checks for a token, and the Connections screen shows the token message
rather than the owner 503, which it could only do if the owner gate passed.

What remains is that `NOTION_API_TOKEN` is not reaching the deployed runtime.

1. **Correction to the previous note.** Variables do not resolve the way steps
   1 and 3 assumed. [App Hosting's
   order](https://firebase.google.com/docs/app-hosting/configure) is console →
   `apphosting.<env>.yaml` → `apphosting.yaml`: "values set in the Firebase
   console always override, or take precedence over, values set in
   `apphosting.yaml`". A declaration in the file cannot overwrite the console's
   value, so keeping the token out of `apphosting.yaml` bought nothing and left
   the runtime with no declaration to mount. `.env.example` said the opposite of
   the old note all along. `NOTION_API_TOKEN` is now declared in
   `apphosting.yaml` as `secret: NOTION_API_TOKEN`, the same shape as
   `GEMINI_API_KEY`; that names the Secret Manager secret and stores no value
   in the repo.
2. **A console change needs a rollout.** "Changes saved without deploying take
   effect on your next rollout and don't affect the current one." If the secret
   was attached in the console but no rollout has happened since, the running
   backend still has no token. This is the most likely cause of the current
   state.
3. **Grant the App Hosting service agent access** before the next deploy. A
   secret parameter is "checked against existence in Cloud Secret Manager and
   load[ed] during rollout", so an absent secret or a missing grant now **fails
   the rollout** rather than resolving empty:
   ```
   firebase apphosting:secrets:set NOTION_API_TOKEN --project studio-4677603495-e05e8
   firebase apphosting:secrets:grantaccess NOTION_API_TOKEN --project studio-4677603495-e05e8
   ```
   Still unverified from here: the container has no Google Cloud credentials, so
   Secret Manager and its IAM bindings are not reachable.
4. **For local development**, put the token in `.env.local`. It is not read from
   `apphosting.yaml` outside a rollout.
