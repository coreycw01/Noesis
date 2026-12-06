# Noesis ↔ Notion Integration — Step 1 Architecture Audit

**Date:** December 6, 2026
**Scope:** Spec §13 step 1 ("Inspect the existing application and report its actual architecture") and the
read-only half of step 3 (schema validation). No application code has been changed. No Notion
connection has been established.

---

## 1. What the application actually is

| Layer | Reality |
|---|---|
| Framework | Next.js 16.4.6, App Router, `trailingSlash: true`, React 19.3.1, TypeScript strict |
| UI | Tailwind 3 + Radix primitives (shadcn-style), three Tailwind configs (app / public / startup) |
| Hosting | Firebase App Hosting (`apphosting.yaml`), project `studio-4677603495-e05e8`, `maxInstances: 3` |
| Mobile | Capacitor 8 Android wrapper over a static export (`capacitor-www`) |
| Data | Cloud Firestore, all user data under `/users/{uid}/…` |
| Auth | Firebase Auth in the browser; API routes verify the ID token with the Admin SDK |
| AI | Google Gemini (`gemini-2.5-flash`) through one server route |
| Tests | `tsx --test` over `tests/logic` (pure functions), `tests/security`, `tests/emulator` (rules) |

### 1.1 The decisive fact: the server does not read workspace data

Every philosophical record is read and written **directly from the browser** with the Firestore web
SDK — `useNoesisWorkspaceData` → `useCollection`/`useDoc` → `readexRefs(db, uid)`
(`src/lib/firestore-schema.ts`). Access is governed by `firestore.rules`, owner-only.

The seven API routes are stateless helpers. The only server-side touch of `/users/{uid}` anywhere in
the codebase is a `recursiveDelete` in the account-deletion route:

```
src/app/api/account/delete/route.ts:18   firestore.recursiveDelete(firestore.doc(`users/${user.uid}`))
```

`adminFirestore()` is otherwise used only for rate-limit counters under `apiUsage/*`.

**Consequence for this project:** there is today no server-side path that can read a concept, a
position or the profile. A Notion sync service needs one, and that is a new pattern in this codebase,
not an extension of an existing one. Decision required — see §4.1.

### 1.2 API route contract (every route follows it)

```ts
export const runtime = 'nodejs';
export async function POST(request: Request) {
  const user = await requireApiUser(request);          // Firebase ID token + verified email + optional App Check
  await enforceUsageLimit(user.uid, '<action>');       // per-minute + per-day counters in Firestore
  const input = await parseBoundedJson(request, zodSchema, maxBytes);
  …
  return NextResponse.json({ result, requestId: user.requestId });
  // catch → apiErrorResponse(error, requestId) for ApiError, generic 500 otherwise
}
```

Supporting pieces: `src/lib/server/api-security.ts` (auth, bounded JSON, error envelope),
`src/lib/server/rate-limit.ts` (`UsageAction` union + `DEFAULT_LIMITS`),
`src/lib/server/api-error.ts`, `src/lib/user-facing-errors.ts`. Server-only modules open with
`import 'server-only'`. The browser attaches credentials through `authenticatedFetch`, which refuses
any URL that is not same-origin `/api/*` (`src/lib/noesis-api-url.ts`).

Existing routes: `account/delete`, `contextual-ai`, `import-document`, `markup-cleanup`,
`source-metadata`, `source-search`, `usage`.

### 1.3 Secrets

`GEMINI_API_KEY` is the existing precedent: declared in `.env.example`, referenced in
`apphosting.yaml` as `secret: GEMINI_API_KEY` (Secret Manager) with `availability: [RUNTIME]` only,
read only inside `import 'server-only'` modules. A Notion token follows the same path. Satisfying
acceptance test 12 requires nothing new beyond following this pattern.

### 1.4 AI has no write capability today

`src/app/api/contextual-ai/route.ts` returns text. The browser decides whether to persist it, and
accepted output is recorded as provenance (`src/lib/ai-provenance.ts`, `aiProvenance`,
`assistanceExchanges`). There is no agent loop and no tool-calling surface. Spec §5's
"AI agents must not have unrestricted profile-write tools" is currently true by construction; the
work is to keep it true once a sync service exists.

### 1.5 Content Security Policy

`next.config.ts` sets `connect-src 'self' https://*.googleapis.com …`. The browser cannot reach
`api.notion.com`, and should not be given the chance to. All Notion traffic is server-side. No CSP
change is needed.

### 1.6 Firestore collections (actual names)

```
/users/{uid}/media            sources
/users/{uid}/annotations
/users/{uid}/concepts         Concept
/users/{uid}/questions        Question      ← "Inquiries" in the UI and in Notion
/users/{uid}/vault            VaultEntry    ← "Positions" in the UI and in Notion
/users/{uid}/drafts           Draft         ← "Works"
/users/{uid}/practices        Practice
/users/{uid}/timeline         TimelineEvent
/users/{uid}/positionVersions PositionVersionRecord
/users/{uid}/thinkingEvents   ThinkingEvent
/users/{uid}/beliefProfiles, insights, links, atlasMaps, unknowns,
              thinkingPatterns, thinkingMetrics, practiceLogs, workRevisions
/users/{uid}/profile/main                   UserProfile          ← the philosophical profile
/users/{uid}/profile/privacy                ProfilePrivacySettings
/users/{uid}/profile/metacognitionSummary
/users/{uid}/settings/{19 documents}
```

`firestore.rules` gates writes through an explicit `allowedWorkspaceCollection()` allowlist plus
field-size validation in `validCommonShape()`. **Any new collection is refused until it is added to
that allowlist.** Schema version is tracked in `readexSchemaDoc()` (currently `version: 5`) and
mirrored to `/users/{uid}/settings/schema` and `docs/firestore.schema.json`.

---

## 2. Notion resources — verified

All seven IDs in the spec resolve, and every property, type and select option matches §4 and §8
exactly. Nothing needs to be created or altered in Notion.

| Resource | Verified |
|---|---|
| Workspace page `42e715ba-27de-815a-…` | "Noesis — Workspace", holds all six inline databases + the profile page |
| Philosophical Profile `…-81d8-a4ec-…` | Four sections, all "Not yet initialized", protection callout present |
| Concepts `…-818f-9e7a-…` | 10 common properties + `Definition` |
| Inquiries `…-81e6-8c19-…` | 10 common + `Question`, `Conclusion` |
| Positions `…-8182-9ead-…` | 10 common + `Claim`, `Evidence`, `Challenges` |
| Practices `…-8116-aefa-…` | 10 common + `Protocol`, `Outcomes` |
| Evolution `…-81cf-ab5c-…` | 10 common + `Previous position`, `Revised position`, `Decision date` |
| Attention Center `…-81cd-ba11-…` | All 12 properties, `Kind`/`Decision`/`Priority` options exact |

Select options confirmed: Stage `Draft/Developing/Review ready/Reviewed`; Endorsement
`Exploring/Testing/Endorsed/Rejected/Deferred`; Review priority `Normal/High`; Kind
`Maturity/Contradiction/Extension/Profile proposal/Qualification`; Decision
`Pending/Discussing/Approved/Rejected/Deferred`.

**This verification was performed through a session-level Notion connector, not through the
application.** It proves the resources and schemas exist. It does **not** satisfy acceptance test 1,
which requires Noesis's own integration token to retrieve them. That test remains unrun.

**One finding worth acting on:** the workspace page sits at `Documents / Mind Journal / Mind`, nested
inside the existing Mind Journal. Given §11 ("do not automatically import existing Mind Journal
beliefs"), the sync must address records by explicit data-source ID only and must never discover
content by walking the page tree. Recorded here as a hard constraint on the client design.

---

## 3. Collection mapping

| Notion | Firestore | Notion property ← Noesis field |
|---|---|---|
| Concepts | `concepts` / `Concept` | `Name` ← `name`; `Definition` ← `description`; `Source URL` ← deep link; `User words` ← user-authored text; `AI analysis` ← `definitionProvenance`/`boundaryReview` |
| Inquiries | `questions` / `Question` | `Name` ← derived title; `Question` ← `text`; `Conclusion` ← `resolutionSummary` ?? `answer` |
| Positions | `vault` / `VaultEntry` | `Name` ← `title`; `Claim` ← `statement`; `Evidence` ← `evidenceFor[]`; `Challenges` ← `evidenceAgainst[]` + `assumptions[]` |
| Practices | `practices` / `Practice` | `Name` ← `title`; `Protocol` ← `action` + `observationMethod`; `Outcomes` ← `observedOutcome` / `conclusion` |
| Evolution | **unresolved — see §4.2** | `Previous position` / `Revised position` / `Decision date` |
| Philosophical Profile | `profile/main` / `UserProfile` | page sections ← `philosophyStatement`, `philosophyName`, `intellectualFocus[]`, `currentThemes[]`, `disciplines[]`, `learningSeason` |

`Noesis ID` carries the Firestore document ID. `Workspace ID` carries the Noesis workspace
identifier required by §10 — introduced now even though only one workspace exists.

Confirmed consistent with §4: Atlas (`atlasMaps`) and Exercises (`exercise-games`, `thought-games`)
have no synced collection. Works (`drafts`) likewise has none, which matches the six supported
collections.

### 3.1 New Firestore state this integration requires

None of this exists yet; each needs an `allowedWorkspaceCollection()` entry and a schema-version bump.

```
/users/{uid}/notionLinks/{linkId}      persistent record↔page mapping
    collection, noesisId, notionPageId, notionDataSourceId, workspaceId,
    noesisUpdatedAt, noesisContentHash, notionLastEditedTime, lastSyncedAt,
    lastDirection, conflictState, schemaVersion
/users/{uid}/attention/{reviewId}      Attention Center items (dedup key, defer/dismiss state)
/users/{uid}/settings/notionSync       connection status, cursors, last error, schema version
```

The mapping record's `noesisContentHash` + `notionLastEditedTime` pair is what makes acceptance
tests 3 and 10 (retrieve an authorized Notion edit; concurrent changes cause no silent loss)
testable rather than aspirational: a sync compares both sides against the last-synced snapshot and
reports a conflict instead of writing when both have moved.

---

## 4. Decisions needed before step 2

### 4.1 How the server reads workspace data

- **(a) Admin SDK server-side reads.** The sync route reads `/users/{uid}/…` with the Admin SDK after
  `requireApiUser`. Works with the tab closed, supports scheduled sync, and the server can compare
  both sides itself — which is what conflict detection and §7's continuous comparison actually
  require. Cost: a new server read surface over all user data.
- **(b) Client posts record payloads.** No new server read surface. But sync only happens while a tab
  is open, the browser decides what the server sees, and the server cannot independently verify the
  current state of a record it is about to overwrite — which weakens tests 10 and 11.

**Recommendation: (a).** (b) cannot honestly satisfy the conflict-detection requirements.

### 4.2 What "Evolution" means

Three existing stores overlap, and the spec's Evolution fields do not match the largest one:

- `timeline` / `TimelineEvent` — `entityType`, `eventType`, `reason`, `date`. Broad activity history.
  No previous/revised pair.
- `positionVersions` / `PositionVersionRecord` + `VaultEntry.versionHistory` — actual before/after
  position text. **Matches `Previous position` / `Revised position` / `Decision date` directly.**
- `thinkingEvents` — fine-grained metacognition log, far higher volume than a Notion database should
  receive.

Reading §5 step 7 ("record the previous position, revised position, source, approval and date in
Evolution") together with §4, the Notion Evolution database is a record of *reviewed revisions*, not
an activity feed. **Recommendation: `positionVersions` plus profile-approval records only.** Syncing
`timeline` or `thinkingEvents` would flood it.

### 4.3 Where profile protection is actually enforced

§5 asks for enforcement at the backend authorization layer. Stated precisely, so the guarantee is
not overclaimed:

- Under current rules the **user's own browser can write `profile/main` freely**. That is correct and
  should not change — the user editing their own profile by hand is not the threat.
- The threat is an automatic, inferred or Notion-sourced change. Enforcement therefore means:
  1. one server route is the only path for a Notion-sourced or proposal-derived profile write;
  2. it validates the authenticated uid, the stored proposal ID, the exact proposed diff, and a hash
     of the current profile version — rejecting stale, altered or replayed approvals;
  3. it writes the Evolution record in the same transaction as the profile change;
  4. no AI module is given a profile-write function at any level, and the sync engine's
     collection-write map simply does not contain the profile.
- A backend gate cannot prevent the account owner from editing their own profile, and claiming
  otherwise would be false. What it prevents is a change arriving without a matching approval.

### 4.4 Notion client

No Notion dependency is installed. Either `@notionhq/client` or a thin `undici`-based client
(`undici` is already a dependency). The spec's IDs are **data source** IDs, which is the correct
granularity for the current API generation — but I will verify the live request/response shape and
required API version header against Notion's current documentation before writing the client rather
than relying on recall, since this part of the Notion API changed recently.

---

## 5. Blocker

Step 2 requires the integration token. It is not present in this environment, and nothing beyond
read-only inspection can be verified without it:

1. Create an internal integration in the Notion workspace that owns these pages.
2. Share the **Noesis — Workspace** page with it (the six databases and the profile page inherit).
3. Provide the secret so it can be stored in Secret Manager as `NOTION_API_TOKEN` and referenced from
   `apphosting.yaml` with `availability: [RUNTIME]`.

Until then, per §13's closing line, no part of this integration is reported as working.

## 6. Status against the acceptance tests

| # | Test | Status |
|---|---|---|
| 1 | Notion resources retrievable | Resources and schemas verified out-of-band. **Not** verified through Noesis's token. |
| 2–11 | — | Not started; blocked on §5 and the decisions in §4 |
| 12 | Credentials never in browser responses or source control | Pattern established and understood; nothing to verify yet |
