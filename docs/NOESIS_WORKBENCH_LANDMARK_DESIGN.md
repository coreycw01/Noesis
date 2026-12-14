# One workbench landmark: design note

Scope: the shared detail anatomy in the visual-thinking handoff (§1 landmarks,
§5 the compact workbench marker, §7 step 3 "apply the shared detail layout").
The instruments themselves — the Position Arch, the Concept caliper, the Praxis
run, the Inquiry scale — are not touched here.

## Baseline, read from the current checkout

| Handoff item | What the code actually does today |
| --- | --- |
| Same visual order on every detail | `RecordPage` → `RecordHeader` → `ItemWorkspace` → workbench → `RecordFooter`. Held by all seven details (Concept, Inquiry, Position, Praxis, Annotation, Source, Goal). |
| "Keep the visible word **Workbench**" | **Fails.** The shared tab in `ItemWorkspace` reads **Workspace**. The word *Workbench* is visible on exactly one detail, Concepts, via `BenchBand`. Inquiry and Position carry it only as an `aria-label` on a tab list that is `display: none` above 1024px. |
| One shared workbench symbol | Two copies of `Hammer` (`ItemWorkspace`, `BenchBand`), no shared constant; a `Wrench` lives in Settings for something else. |
| A compact marker that stays while the instrument is active, then releases before the footer (§5) | **Missing.** Nothing marks the workbench while you work in it. `.noesis-instrument-tabs` is sticky under 1024px; above that nothing is. |
| One quiet next move | Derived on all three (`guide` in `InquiryDetail`, `ConceptEncyclopedia`, `BeliefVault`) — but shown three ways: Concept and Position through `RecordPath`, Inquiry as a bare `<p className="mb-3 text-sm text-muted-foreground">`. `NextMove` in `RecordDetail.tsx` is used by no detail page. |
| Inquiry evidence scale | Present and wired: `InquiryScale` (2 answers → beam, 3–4 → spring scales, 5+ → meter, <2 → empty beam with the next move) rendered by `InquiryDetail` at `inq-weigh`. Not missing; no duplicate needed. |

Lint baseline before any change: 0 errors, 26 pre-existing warnings.

## What this change does

1. **One symbol, one word, one place.** A single exported `WORKBENCH_ICON` and
   `WORKBENCH_LABEL`. The shared tab becomes **Workbench**. Every detail that
   has a workbench shows that word.
2. **A compact marker.** `WorkbenchMarker` is a slim sticky row: the symbol,
   the word *Workbench*, and a short note about this instrument.
3. **One shape for the next move.** Inquiry's guide paragraph becomes the
   shared `NextMove`, so the quiet next move reads the same on Concept,
   Inquiry and Position.

## Tradeoffs taken

**Hammer, not wrench.** The handoff says a wrench "is already present in the
shared workflow control; retain it or prototype one clearer alternative." What
is actually in that control is a hammer; the wrench is in Settings, where it
means configuration. Standardising on the hammer keeps the symbol the app
already shows on every detail and leaves the wrench meaning one thing. It is a
one-line change in `workbench-landmark.ts` if the wrench is preferred.

**CSS sticky, not an observer.** "Stays visible while its instrument is active,
then releases before the footer" could be an `IntersectionObserver` that
toggles a fixed bar. Instead the marker is `position: sticky` inside the
workbench region, which ends above `RecordFooter`. The release before the
footer then falls out of the layout rather than out of a scroll listener: no
scroll handler, no hijack, nothing to desynchronise, and it cannot outlive its
region. The cost is that the marker cannot float over the footer or animate in
on scroll — neither of which the handoff wants.

**Not covering the selected section.** The marker adds its own height to the
scroll offset that `RecordSection` anchors use (`scroll-margin-top`), so
pressing a path stop or landing on a focused section still clears both the
sticky path and the marker. The marker is `pointer-events: none` except for its
own content, has no controls of its own, and so never takes keyboard focus or
sits in the tab order ahead of the instrument.

**One row, not two, on phones.** Under 1024px the instrument's stop tabs are
already sticky. The marker sits directly above them inside the same sticky
region so the two read as one block, rather than two separately sticking rows.

**Reduced motion.** The marker has no entrance animation at all, so there is
nothing to disable. It appears because its region is on screen, which is true
instantly whether or not motion is allowed.

## Deliberately not done here

- Replacing `BenchBand`'s prose or any instrument's internals.
- The Annotation Apply branching surface (§3) and the Context Desk clickable
  scene (§4): larger pieces, reported in the pull request rather than started
  half-way.
