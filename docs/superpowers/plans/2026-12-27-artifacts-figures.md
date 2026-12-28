# Artifacts Figures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Artifacts the twin of the Atlas page, with shareable figures grown from the records inside each Artifact.

**Architecture:** Atlas and Artifacts render through one shared page frame. A pure function turns an Artifact into a figure (parts, stars, lines); one SVG component draws it on the map, shelf, editor, poster and visitor page. Sharing extends the existing publish, preview and revoke API.

**Tech Stack:** Next.js 16.5.2, React 19, TypeScript, SVG, Zod, Firestore, `node:test` through `tsx`, Playwright for browser checks.

**Spec:** `docs/superpowers/specs/2026-12-27-artifacts-figures-design.md`. Visual reference: `prototypes/artifact-figures/index.html`, since removed and in git history (the drawing functions in its script were the starting point for Task 2).

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code. Add no dependencies.
- Atlas must look and behave exactly as it does now.
- 24 records per Artifact stays the limit. Every record gets exactly one star.
- Same Artifact in, same figure out. Posture comes from the Artifact ID, never its name.
- Connected parts grow up to 35% longer and gain one band per connection, up to four.
- Only Concepts and published Works can be public. No private title, text, record ID or Artifact ID may reach a visitor.
- Old stored fields stay valid. No data migration.
- Motion follows the app's settings (`motionResponds()` in `src/lib/motion.ts`).
- User-facing words: Constellations / Artifact / Records for zoom levels; Map / Skies / Connections / Shelf for tabs.
- This plan covers stages 1 to 4 of the spec. Tree, Lantern and Mountain get their own plan.

## Review Focus

1. 24 records of one kind: every record still has its own star (the prototype loses Positions past 12). Pinned in Task 2.
2. An Artifact with 0 records, or whose records were deleted: a faint figure and "Unavailable" labels, never a crash or blank map. Pinned in Tasks 2 and 4.
3. An Artifact saved before this work, with crescent, freeform or old look fields: opens, keeps its data on save. Pinned in Task 3.
4. A private record added after a link is published: it shows only as an anonymous part. Pinned in Task 7.
5. Very long names, or names with `<`, `&` or emoji, on a poster: they wrap or shorten and never break the image. Pinned in Task 6.

## Files

| File | Responsibility |
|---|---|
| `src/components/shared/MapPageFrame.tsx` (new) | Header, tabs, search, tools and map area shared by both pages |
| `src/lib/artifact-figure.ts` (new) | Records and connections in, figure geometry out; figure list, part names, main stars |
| `src/lib/artifact-figures/owl.ts`, `key.ts`, `ship.ts` (new) | One figure's drawing each |
| `src/components/Artifacts/ArtifactFigure.tsx` (new) | Draws a figure as SVG |
| `src/components/Artifacts/ArtifactSky.tsx` (rewrite) | The zoomable map |
| `src/components/Artifacts/ArtifactMapPanel.tsx` (new) | Side panel |
| `src/components/Artifacts/ArtifactSkies.tsx`, `ArtifactConnections.tsx`, `ArtifactShelf.tsx` (new) | The other three tabs |
| `src/components/Artifacts/ArtifactEditor.tsx` (new) | Editor, moved out of the 791-line route page |
| `src/components/Artifacts/ArtifactSharePanel.tsx` (new) | Poster and link |
| `src/lib/artifact-poster.ts` (new) | Poster as an SVG string |
| `src/components/pages/ArtifactsRoutePage.tsx` | Loading, saving and tab choice only |
| `src/lib/artifacts.ts`, `product-records.ts`, `product-sharing.ts`, `server/product-workspace.ts`, `server/product-sharing.ts` | Data and rules |

---

## Stage 1: Page match

### Task 1: Shared page frame

**Files:** Create `src/components/shared/MapPageFrame.tsx`. Modify `src/components/Atlas/ConceptAtlas.tsx` (header and map wrapper), `src/components/pages/ArtifactsRoutePage.tsx`, `NoesisRouteContent.tsx` (pass `onNavigate`), `src/app/prototype-skin.css`, `src/app/record.css`. Create `scripts/check-map-page-match.mjs`.

**Interfaces — Produces:**

```ts
export function MapPageFrame<T extends string>(props: {
  title: string; description: string; actions: React.ReactNode;
  section: T; onSectionChange: (id: T) => void; sectionsLabel: string;
  sections: WorkspaceTabItem<T>[];
  search?: { label: string; value: string; onChange: (v: string) => void;
    results: { id: string; label: string }[]; onPick: (id: string) => void; empty: string };
  tools?: React.ReactNode;        // contents of the Map tools menu
  toolbarExtra?: React.ReactNode; // Atlas's active custom-map name
  headerExtra?: React.ReactNode;  // Atlas's timeline row
  fullScreen: boolean; onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  children: React.ReactNode;
}): React.JSX.Element
```

- [ ] **Step 1:** Save "before" screenshots of `/demo/atlas/` at 1360×850 and 390×844, light and dark, for all four Atlas tabs.
- [ ] **Step 2: Write the failing check.** `scripts/check-map-page-match.mjs [baseUrl]` opens both demo pages at those sizes and themes and compares `getBoundingClientRect()` of the page title, tab list, search box, Map tools button, Evolution button, `.noesis-territory`, `.noesis-territory__levels`, `.noesis-territory__zoom` and `.noesis-territory__panel`. It fails on any top, left or height difference over 1px, except width of the title and levels. It exits 1 and prints each mismatch.
- [ ] **Step 3:** Run it against the dev server. Expected: FAIL, including the map starting 88px lower.
- [ ] **Step 4:** Move Atlas's header markup into `MapPageFrame` unchanged and use it in `ConceptAtlas`. Keep `data-atlas-section` on the root for both pages, since the compact header CSS reads it.
- [ ] **Step 5:** Use the frame in `ArtifactsRoutePage` with tabs `map`, `skies`, `connections`, `shelf`. Evolution calls `onNavigate('evolution')`. Search covers Artifact names and record titles. Map tools holds New artifact, then the three `COLLECTION_SORT_OPTIONS`, then Pinned only.
- [ ] **Step 6:** Remove the `.noesis-sky` panel and `.noesis-artifact-map` size and background rules. Set Artifacts to the same ambient value as Atlas in `NoesisPlace.tsx`.
- [ ] **Step 7:** Create `ArtifactSkies`, `ArtifactConnections` and `ArtifactShelf`. Skies: group cards with rename and move. Connections: every link with both titles and its explanation, broken ones first and labelled "Missing record". Shelf: existing pins plus New artifact.
- [ ] **Step 8:** Run the check again. Expected: PASS. Compare Atlas with Step 1's screenshots. Expected: no visible difference on any tab.
- [ ] **Step 9:** Run typecheck, lint and logic tests. Commit: `Artifacts: share Atlas's page frame`.

## Stage 2: Figures and zoom

### Task 2: Figure engine

**Files:** Create `src/lib/artifact-figure.ts`, `src/lib/artifact-figures/{owl,key,ship}.ts`, `src/components/Artifacts/ArtifactFigure.tsx`, `scripts/figure-sheet.mjs`. Test: `tests/logic/artifact-figure.test.ts`.

**Interfaces — Produces:**

```ts
export const ARTIFACT_FIGURES = ['owl', 'key', 'ship'] as const;
export type ArtifactFigureId = typeof ARTIFACT_FIGURES[number];
export interface FigurePart { key: string; kind: ArtifactRecordType; degree: number }
export interface FigureStar { key: string; kind: ArtifactRecordType; x: number; y: number; main: boolean; rank: number }
export interface ArtifactFigureShape {
  figure: ArtifactFigureId; ink: string; bold: boolean;
  faint: { d: string; opacity: number; fill: number; width: number }[];
  lit: { key: string; d: string; fill: number }[];
  bones: [number, number, number, number][]; joints: { x: number; y: number }[];
  stars: FigureStar[];            // rank 0 is the main star; ranks 0-8 are the far level's bright stars
}
export function growFigure(input: { figure: ArtifactFigureId; parts: readonly FigurePart[]; seed: string; ink: string; bold: boolean; mainKey?: string }): ArtifactFigureShape
export function artifactFigure(artifact: Pick<Artifact, 'id' | 'nodes' | 'links' | 'look'>): ArtifactFigureShape
export function suggestedFigure(kinds: readonly ArtifactRecordType[]): ArtifactFigureId
export function figureSeed(artifactId: string): string // one-way 8-hex hash, safe to publish
export const FIGURE_PART_NAMES: Record<ArtifactFigureId, Record<ArtifactRecordType, string>>
// ArtifactFigure.tsx
export function ArtifactFigure(props: { shape: ArtifactFigureShape; detail?: 'stars' | 'full' }): React.JSX.Element
```

Figures are drawn in a box from -190 to 190. Suggested figure by most common kind: Concept, Inquiry, Annotation → owl; Position, Work → key; Practice, Source → ship; none → owl.

- [ ] **Step 1: Write failing tests** with these names and assertions:
  - *every record has one star at any count*: for each figure, for counts 0 to 24 mixed and 24 of each single kind, `stars.length === count` and star keys are unique.
  - *every star is inside the box*: all x and y within ±190, same inputs.
  - *stars do not sit on each other*: minimum distance between two stars is at least 9 units, same inputs. (At the Artifact level on desktop, 9 units is about one 13px icon.)
  - *the same Artifact draws the same way*: two calls are `deepEqual`.
  - *renaming changes nothing*: changing `title` gives a `deepEqual` shape.
  - *a new ID changes posture*: same records, different ID, `bones` differ.
  - *a connection changes the figure*: adding one link changes both linked parts' `d` and no other lit part's `d`.
  - *the main star is the most connected, or the chosen one*: rank 0 follows degree, then record order; `look.mainStar` wins when it names a record present.
  - *an empty Artifact is a faint figure*: `lit` and `stars` empty, `faint.length > 0`.
- [ ] **Step 2:** Run `npx tsx --test tests/logic/artifact-figure.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Port the prototype's `owl`, `key`, `ship` and helpers to the files above. Seed from `figureSeed(id)`. Give each kind enough places for 24. Scale a part's length by `1 + 0.35 * Math.min(degree, 4) / 4` and add `Math.min(degree, 4)` bands. Strengthen the ship's far outline: hull, masts and sail edges must all be in `bones`.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** `scripts/figure-sheet.mjs <figure>` writes one PNG to the path given in `--out`: counts 0, 1, 3, 9, 15, 24 as stars only and in full, 24 of one kind for each kind, and two IDs with identical counts side by side. Look at all three sheets and fix anything clumsy.
- [ ] **Step 6:** Commit: `Artifacts: grow figures from records and connections`.

### Task 3: Store and return the look

**Files:** Modify `src/lib/artifacts.ts` (`ArtifactLook`, `prepareArtifactSave`, `removeArtifactNode`), `src/lib/product-records.ts`, `src/lib/server/product-workspace.ts:257`. Test: `tests/logic/product-additions.test.ts`.

**Interfaces — Produces:** `ArtifactLook` gains `figure?: ArtifactFigureId`, `mainStar?: string` (a record key, at most 1500 characters) and `frame?: 'plain' | 'double' | 'ring'`. Export `ARTIFACT_FRAMES`. New `artifactListItem(id: string, data: Record<string, unknown>)` in `product-workspace.ts` builds one list entry.

- [ ] **Step 1: Write failing tests:** *a chosen figure, main star and frame survive save and reopen*; *a main star for a record not in the Artifact is dropped on save*; *removing a record clears it as main star*; *an old Artifact with crescentMode, base, rings and core still validates and keeps those fields*; *the Artifact list includes look*.
- [ ] **Step 2:** Run the file. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement. Move the list entry at line 257 into `artifactListItem`, adding `look` when present.
- [ ] **Step 4:** Run it. Expected: PASS. Commit: `Artifacts: keep the figure and return the look in lists`.

### Task 4: The map

**Files:** Rewrite `src/components/Artifacts/ArtifactSky.tsx`. Create `ArtifactMapPanel.tsx`, `src/lib/artifact-map-labels.ts`. Modify `ArtifactShelf.tsx`, `artifact-constellations.ts` (spacing for the 380-unit figure box), `src/app/look.css`, `src/lib/demo-workspace.ts`. Test: `tests/logic/artifact-map-labels.test.ts`, `artifact-constellations.test.ts`. Delete `ArtifactPlate.tsx` after moving the pin to Shelf.

**Interfaces — Consumes:** `artifactFigure`, `ArtifactFigure`, `FIGURE_PART_NAMES`. **Produces:**

```ts
export interface LabelBox { key: string; x: number; y: number; width: number; height: number; priority: number }
export function placeLabels(labels: readonly LabelBox[], icons: readonly { x: number; y: number; size: number }[],
  field: { width: number; height: number }, blocked: readonly DOMRectReadOnly[]): Map<string, { left: number; top: number }>
```

- [ ] **Step 1: Write failing tests:** *a label never covers an icon or another label*; *labels stay inside the field and out of blocked areas*; *a label with no room is left out*; *higher priority is placed first*; *skies do not overlap with figures at full size* (constellation layout, 50 Artifacts in 8 skies).
- [ ] **Step 2:** Run both files. Expected: FAIL.
- [ ] **Step 3:** Implement `placeLabels`, trying right, left, below, above.
- [ ] **Step 4:** Rebuild the map, keeping the current camera (wheel, pinch, drag, glide). Far: stars and lines, ranks 0 to 8 bright. Middle: figure fades in, icons, names, dotted connections. Near: record cards; under 768px, one card at the bottom. Closest zoom is where a card and its star fit the field. Add only stars and lines for figures that are off screen or too far for detail.
- [ ] **Step 5:** Build the panel with Atlas's classes and phone sheet. States: nothing selected (with New artifact); sky; Artifact (record list, constellation move, Pin, Edit); record (text, connections, Open record); and "What the figures mean", listing `FIGURE_PART_NAMES`. Missing records read "Unavailable Concept" and so on.
- [ ] **Step 6:** Update the map export to draw the new figures. Expand demo data to six Artifacts covering all three figures, with one of 3 records, one of 24, and one with a missing record.
- [ ] **Step 7:** Run logic tests, typecheck, lint and the Task 1 check. In a browser, on desktop and phone sizes: click, wheel, pinch, keyboard only, reduced motion, light and dark. With 50 Artifacts of 24 records, a five-second drag must have a median frame time under 20ms.
- [ ] **Step 8:** Commit: `Artifacts: constellations that open into figures and records`.

**Checkpoint: send Corey the three figure sheets and map screenshots. He approves each figure before Stage 3.**

## Stage 3: Making one

### Task 5: Editor

**Files:** Create `src/components/Artifacts/ArtifactEditor.tsx`, moving `ArtifactRecordPicker` and `ArtifactEditor` out of the route page. Modify `ArtifactsRoutePage.tsx`. Delete `src/lib/artifact-sigil.ts`, `ArtifactSigil.tsx` and `tests/logic/artifact-sigil.test.ts` once nothing imports them; first move its pin-storage test into a new `tests/logic/artifact-pins.test.ts`.

**Interfaces — Produces:** `ArtifactEditor({ initial, records, reviewMode, onBack, onSave })`, same types as today. New `artifactLookChange(look, change): ArtifactLook | undefined` in `artifacts.ts` merges a change, drops empty settings and returns `undefined` when none remain.

- [ ] **Step 1: Write failing tests** in `product-additions.test.ts`: *clearing every choice stores no look*; *changing the figure keeps ink, line and frame*; *changing the look keeps old stored fields*.
- [ ] **Step 2:** Run. Expected: FAIL. Implement `artifactLookChange`. Run. Expected: PASS.
- [ ] **Step 3:** Build the editor: name; figure choice shown as small live figures of this Artifact's own records; record picker with "Adds a wing feather" from `FIGURE_PART_NAMES`; connections with explanations; ink, main star, line (Fine, Bold) and frame. The live figure sits beside them. A new part draws itself in, and appears at once with motion off.
- [ ] **Step 4:** Remove crescent, freeform, layout, base shape, rings, centre-mark and drag controls. Remove their now-unused helpers, but keep the stored types and validation.
- [ ] **Step 5:** In the demo: create an Artifact from three records, connect two, choose a look, save, reload, and find it unchanged on the map. Leaving with unsaved changes still asks first.
- [ ] **Step 6:** Run all checks. Commit: `Artifacts: an editor that grows the figure as you build`.

## Stage 4: Sharing

### Task 6: Poster

**Files:** Create `src/lib/artifact-poster.ts`, `src/components/Artifacts/ArtifactSharePanel.tsx`; add the needed font files under `public/fonts/` with their licences. Modify `src/lib/map-export.ts`. Test: `tests/logic/artifact-poster.test.ts`.

**Interfaces — Produces:** `artifactPoster(input: { title: string; shape: ArtifactFigureShape; tally: string; frame: ArtifactFrame; seed: string; fontCss: string }): string`, a 1080 × 1350 SVG. `loadPosterFonts(): Promise<string>` returns `@font-face` rules with embedded data. `ArtifactSharePanel({ artifact, records, canPublish, onClose })`.

- [ ] **Step 1: Write failing tests:** *the poster holds no record titles*; *a 120-character name fits on at most three lines*; *names with <, & and emoji give valid escaped text*; *each frame draws differently*; *the same Artifact gives the same poster*.
- [ ] **Step 2:** Run. Expected: FAIL. Implement. Run. Expected: PASS.
- [ ] **Step 3:** Add the Poster tab of the share panel, with a preview and PNG saved at double size (2160 × 2700). Open it from Share in the page header and in the Artifact panel; with nothing selected, Share first asks which Artifact.
- [ ] **Step 4:** Save a poster in Chromium and open it. The fonts must be the Noesis fonts, not a fallback. Commit: `Artifacts: save a figure as a poster`.

### Task 7: Public link

**Files:** Modify `src/lib/product-sharing.ts`, `src/lib/server/product-sharing.ts`, `ArtifactSharePanel.tsx`, `src/components/Profile/PublicShareView.tsx`. Create `src/components/Profile/PublicArtifactMap.tsx`. Test: `tests/logic/artifact-sharing.test.ts`; extend the emulator tests if they already cover shares.

**Interfaces — Produces:**

```ts
// artifact publication gains: figure: z.enum(['whole', 'public']).optional()   absent means 'public', so existing links reveal nothing new
export interface PublicFigure { figure: ArtifactFigureId; ink: string; bold: boolean; seed: string;
  mainKey?: string; parts: FigurePart[] }  // private parts have key 'private-1', 'private-2', ...
export function publicFigure(artifact: Artifact, visibleKeys: ReadonlySet<string>, mode: 'whole' | 'public'): PublicFigure
// PublicProjection gains: figure?: PublicFigure
```

- [ ] **Step 1: Write failing tests** on `publicFigure`, using an Artifact whose private records have recognisable IDs and titles:
  - *whole mode has every part but no private IDs*: 24 parts; the JSON contains no private record ID, no title and no Artifact ID.
  - *public mode has public parts only*, and `degree` counts only connections between public records.
  - *a private main star is published under its anonymous key* in whole mode and left out in public mode.
  - *a private record added later appears only as an anonymous part*.
  - *a publication without a figure setting behaves as public only*.
- [ ] **Step 2:** Run. Expected: FAIL. Implement, and call it from `project()`, treating records hidden by the owner as private. Run. Expected: PASS.
- [ ] **Step 3:** Add the Link tab. The owner ticks which Concepts, published Works and explanations are readable, with explanations off to start. "Whole figure" is the default and "Public records only" the alternative. Call preview, show the returned projection with the visitor component, then Publish. An existing link shows its address, Copy and Stop sharing. The share ID is `artifact-<artifact id>`, hashed when it would exceed the 200-character limit. In the demo, preview works and publishing is disabled, as on Atlas.
- [ ] **Step 4:** Use this copy when private records are drawn: "Visitors can tell there are 3 private Inquiries, but not what they say." List each private kind and count.
- [ ] **Step 5:** `PublicArtifactMap` draws the figure with zoom, pan and readable public records. Private stars are not focusable and are described once as "Private records". Links published without a figure keep the current map.
- [ ] **Step 6:** Run logic, security, typecheck, lint and, where Java and the emulator are available, `npm run test:rules`. Say so plainly if the emulator cannot run. With an owner and a signed-out visitor: publish, open, check the returned data for private text, revoke, and confirm the link stops working.
- [ ] **Step 7:** Commit: `Artifacts: publish a figure without exposing private records`.

### Task 8: Final check

- [ ] **Step 1:** Run in parallel: typecheck, lint, logic tests, security tests. Then `npm run build`. Expected: all pass.
- [ ] **Step 2:** Go through every line of the spec's "How we know it works" and record the evidence for each.
- [ ] **Step 3:** Update `docs/NOESIS_DESIGN_SYSTEM.md` with the shared frame and figure rules. Delete `prototypes/artifact-figures/`, now replaced by the real thing. Commit.
