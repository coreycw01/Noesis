# Noesis design system

The audit, the taxonomy, the tokens, the detail-page template and the plan,
in that order. Counts below were measured on `claude/workbench-instruments`
at the start of the refactor and are rechecked at the end of each phase.

## 1. Inventory of inconsistencies

| Area | What was measured | Finding |
| --- | --- | --- |
| Buttons | 200 raw `<button>` vs 52 `<Button>` imports | Four parallel button systems: `ui/button` (cva, uppercase mono), `.noesis-record-tool` (serif, 36px), `.noesis-back-link`, and ~90 one-off Tailwind strings (`underline`, `text-xs hover:text-accent`, `rounded-full border border-[hsl(var(--stage-examine))] ...`). No shared tertiary/link or icon-only primitive, so every page writes its own. |
| Pills / badges | 26 `<Badge>` uses; 100 distinct `rounded-full … border` class strings | Pills are hand-rolled per page (`noesis-tag-chip`, `noesis-territory__chip`, `noesis-tray__chip`, `noesis-relations__chip`, `noesis-loop__badge`, `StageBadge`, plus Tailwind). They mix tag, filter, status and stage meanings with the same look, and set colours directly. |
| Colour | 80 hex literals in TSX, 66 Tailwind palette classes (`bg-red-500`, `text-emerald-600`…), 12 `.noesis-*` chips with their own tints | There is a stage palette (`--stage-*`) but no semantic set: success/warning/danger/info are improvised per page (Atlas uses green/amber/red hexes, Concepts uses Tailwind amber/emerald, prototype uses `--green/--yellow/--red`). `--destructive` is the only semantic token that exists. |
| Eyebrow / section labels | 12 distinct `font-code text-[8–10px] uppercase tracking-*` recipes, 350+ occurrences | Same semantic (a small caps label) in 12 sizes and 6 trackings. Should be one `.noesis-label` with two sizes. |
| Form controls | 42 raw `<input>` vs 101 `<Input>`; 22 raw `<select>` vs 21 `<Select>`; 3 distinct raw input class strings | Search fields and inline selects bypass `ui/input` and `ui/select`, so focus rings, heights and disabled states differ (28px/36px/44px). |
| Tabs | `WorkspaceTabs` (7 files), `ui/tabs` (1), handmade `role="tablist"` (2), `WorkbenchFlow` (4) | Four tab implementations. `WorkbenchFlow` (numbered rings) is being retired by the approved prototype. |
| Overlays | 20 `DialogContent`, 3 `SheetContent`, 1 `AlertDialog`, 12 `ConfirmActionDialog`, 4 custom `fixed inset-0`, 3 `window.confirm` | Three ways to confirm a destructive action (ConfirmActionDialog, AlertDialog, window.confirm) and four hand-built overlays. |
| Cards / panels | 17 `<Card>`; 119 distinct `rounded-(2xl|xl) border …` strings; `WorkbenchPanel` with its own header grammar | Cards are mostly Tailwind one-offs. Radii used: `rounded-full`, `2xl`, `xl`, `lg`, `md`, `sm`, and bracket values; tokens define only `--card-radius` and `--button-radius`. |
| Detail pages | 10 detail surfaces, 4 anatomies | Position/Inquiry/Concept use `RecordTools`+`WorkbenchFlow`+`RecordFooter`; Praxis uses a partial version; Source and Annotation use `PageHeader` only; Work (Atelier) has its own editor chrome; Goals uses `WorkspaceTabs`. Back links, titles (`noesis-page-title` with 3 different size recipes) and metadata placement differ per page. |
| Workflows | Add / link / remove / revise flows | "Add evidence", "Add support", "Link concept", "Remove" appear with different wording, placement (toolbar vs inline vs footer) and feedback (toast in 21 files, inline text elsewhere, none in some). |
| States | 18 files use `PageState`; 8 distinct "No X yet." strings inline | Page-level empty/loading/error states are shared; section-level empties are ad hoc and unstyled. |
| Stage tone | 27 files use `data-stage-tone` | Good: this is the one consistent mechanism. It becomes the backbone of the semantic colour system rather than being replaced. |
| Accessibility | Touch targets forced via `max-sm:min-h-11` on `Button` only | Raw buttons and chips are 24–32px on phones. Focus styles are present on `ui/*` and `.noesis-record-tool`, absent on most Tailwind one-offs. |

### Semantic duplicates vs genuine distinctions

Consolidated (same meaning, different look):
- `noesis-record-tool`, `ui/button[secondary]`, back-link, inline underline buttons → one `Button` with a hierarchy.
- `noesis-tag-chip`, `noesis-territory__chip`, `noesis-tray__chip`, `noesis-relations__chip`, Tailwind pills → `Pill` (interactive: filter/toggle/choice) and `Badge` (read-only: status/kind/count).
- 12 eyebrow recipes → `Label` (`.noesis-label`, sizes `sm`/`md`).
- 3 confirm mechanisms → `ConfirmActionDialog`.
- Raw `<input>`/`<select>` → `ui/input`, `ui/select`, plus a `SearchField` built on `Input`.
- 119 card strings → `Panel` (`.noesis-panel`) with `tone` and `inset` options; `WorkbenchPanel` becomes a `Panel` with a header slot.

Kept distinct (different meaning), and named so:
- **Stage tone** (which part of the loop you are in) vs **semantic status** (good/caution/problem/neutral). A position is `claim`-toned; its "contested" status is `warning`. These never share a token.
- **Pill** (you can press it; it filters, toggles or chooses) vs **Badge** (tells you something; never pressable).
- **Instrument** surfaces (scale, caliper, gauge, day-strip, ember) keep their own drawing styles; they share the panel, label and colour tokens but not component code.
- **Path bar** (one-page flow with named stops) vs **tabs** (switch between unrelated views). Detail pages use the path bar; index pages use tabs.

## 2. Component taxonomy

```
tokens            theme.css        colour, type, space, radius, shadow, motion
primitives        ui/              Button, IconButton, Pill, Badge, Label, Input,
                                   Textarea, Select, Switch, Checkbox, Panel,
                                   Dialog, Sheet, Tooltip, Toast, Skeleton
composites        shared/          PageHeader, SearchField, FilterToolbar, WorkspaceTabs,
                                   ConfirmActionDialog, PageState (empty/loading/error),
                                   SectionEmpty, StageBadge (= Badge tone=stage),
                                   MapPageFrame (the Atlas and Artifacts pages, §7)
record anatomy    shared/record/   RecordPage, RecordHeader, RecordPath (sticky stops),
                                   RecordSection, RecordTools, NextMove, SuggestionCard,
                                   RecordFooter, FooterSection
instruments       <feature>/       InquiryBalance (beam/springs/meter), ConfidenceEmber,
                                   ConceptBoundaryBench, PraxisInstrument, MarkupSurface
pages             pages/, <feature>/  compose the above; own no styling of their own
```

Rules:
1. Pages import primitives and composites; they do not define `rounded-*`, hex colours, or label recipes.
2. A new visual appears first as a token or primitive, then is used.
3. Instrument CSS lives next to the instrument and uses tokens only.

## 3. Design tokens (theme.css)

Colour, all HSL triplets consumed as `hsl(var(--x) / a)`:

| Token | Meaning |
| --- | --- |
| `--background`, `--foreground`, `--card`, `--muted`, `--muted-foreground`, `--border`, `--input`, `--ring` | surfaces and ink (existing) |
| `--accent` | the page's current stage colour, set by `data-stage-tone` (existing) |
| `--stage-encounter/examine/claim/act/integrate/outline/more` | where in the loop (existing; Outline added) |
| `--ok`, `--caution`, `--problem`, `--info`, `--neutral` | semantic status (new). Fits/Same-as = ok; Edge/Not-the-same = caution; Doesn't fit/Opposed = problem |
| `--kind-source`, `--kind-work`, `--kind-position`, `--kind-practice`, `--kind-concept`, `--kind-inquiry`, `--kind-annotation` | what kind of record something is (new; aliased to stage colours so "Evidence = sources colour" is one place) |
| `--destructive` | kept as alias of `--problem` |

Type: `--font-heading` (Playfair), `--font-body` (Spectral), `--font-interface` (Inter), `--font-code` (JetBrains). Scale: `--text-label-sm: 9px`, `--text-label: 10px`, `--text-sm: .875rem`, `--text-base: 1rem`, `--text-lg: 1.125rem`, `--text-title: clamp(1.75rem, 3vw, 2.5rem)`.

Space: `--space-1..8` = 4, 8, 12, 16, 24, 32, 48, 64px. Page gutter `--page-gutter` (existing).

Radius: `--radius-sm: 6px` (inputs, inner rows), `--radius-md: 12px` (panels; = `--card-radius`), `--radius-lg: 18px` (dialogs, instruments), `--radius-pill: 999px`.

Shadow: `--shadow-card`, `--shadow-elevated` (existing). Motion: `--motion-quick`, `--motion-calm`, `--ease-noesis` (existing); all transitions off under `prefers-reduced-motion`.

Sizing: `--control-h: 36px`, `--control-h-sm: 28px`, `--touch-min: 44px` (applied at `max-sm`).

## 4. Shared detail-page template

```
RecordPage                                  max-width 72rem, gutter --page-gutter
├─ RecordHeader
│   ├─ back link (tertiary button, stage-toned)   "Positions" / "Inquiries" / …
│   ├─ DetailLabel  (kind · status Badge · updated)
│   ├─ title  (.noesis-page-title, one size recipe)
│   └─ primary tools (RecordTools: 1 primary + ≤3 secondary, overflow in menu)
├─ RecordPath  (sticky; named stops; "You are here" from state; no numbers)
│   └─ sliding underline: follows the section you are READING (scroll), while the
│      dots keep saying where the WORK stands (record state). Two different facts,
│      two different marks; the guide sentence always follows the record state.
├─ ToolsBand   (thinking tools: instruments you use on your own. Nothing is sent
│   └─ Tool × n   anywhere; each writes its result back into the record.)
├─ BenchBand   (the label that says the writing starts here, and that Noesis may
│               be asked in — every "Ask Noesis" control lives below this line)
├─ RecordSection × n   (title, optional Label, body; tools live INSIDE the section they act on)
│   └─ instrument where the record has one
├─ SuggestionCard × 0–2  (only when the app has a specific suggestion)
└─ RecordFooter — the same four names on every record, in this order
    ├─ Connections  (one disclosure per kind: Sources · Inquiries · Positions ·
    │                Praxis · Works · Concepts, each with its own colour and count)
    ├─ History      (what happened to this record, newest first, one row shape)
    ├─ Record       (meta, provenance, reasoning)
    └─ Danger zone  (only where the record can be deleted from its page)
```

Connections in the footer are **read-only links**: choosing what a record is attached
to belongs to the section where that choice is part of the work (Praxis "Carry
forward", a commitment's "Commit"). The footer is where you go to see what exists,
not to rewire it — except for the two cases where the footer *is* the only home for
the editor (an annotation's concept tags, an inquiry's Works/Praxis linking).

Thinking tools, by record: Inquiry — *what would change my mind*, *steelman another
answer*; Position — *stress test*, *pressure*, *tensions*; Concept — *compare
positions using this concept*. These used to be footer dropdowns, which put the
instruments of self-criticism in the same drawer as provenance metadata.

Stops per record (from the approved prototype):
- Inquiry: Question → Answers → Evidence → Scale → Working answer
- Position: Claim → Grounds → Confidence → Challenges → Revision
- Concept: Definition → Boundary → Relations → Where it stands
- Praxis: Action → Instrument → Review → Carry forward
- Annotation: Passage → Marks → Move down the pipeline
- Source / Work: Overview → Content → Annotations/Marks → Related

Workflow grammar (same on every page): **Add** opens an inline form inside the section; **Pull from workspace** opens the search+filter picker; **Remove** is a tertiary "×" with a one-line undo toast, no dialog; **Delete the record** lives only in the footer Danger zone behind `ConfirmActionDialog`; successful saves show the inline "Saved" tick, not a toast.

## 5. Phased plan

| Phase | Scope | Done when |
| --- | --- | --- |
| 1 Tokens + primitives | semantic colour tokens; Label; Button hierarchy (primary/secondary/tertiary/destructive/icon); Pill; Badge (tone: stage/status/kind); Panel; SearchField; SectionEmpty. Retire `.noesis-record-tool`, `noesis-*__chip`, 12 label recipes. | typecheck/lint pass; primitives documented here; `/demo` renders |
| 2 Record anatomy | RecordPage/Header/Path/Section/SuggestionCard; retire WorkbenchFlow | Inquiry + Position rebuilt on it 1:1 with the prototype |
| 3 Remaining records | Concept, Praxis (+Commitments folded, `/goals` redirect), Annotation markup, Source, Work header | each at parity with prototype or template |
| 4 Index pages + shell | FilterToolbar, WorkspaceTabs, cards, Loop dock, Home desk, Atlas/Evolution chrome, Settings, Exercises games | no page defines its own pill/button/label |
| 5 Sweep | hex/palette classes → tokens; raw inputs → ui; confirm → dialog; touch targets; focus; reduced motion; 200% zoom; high contrast; screenshots desktop+phone | counts in §1 at zero or justified |

## 6. Screen checklist

Updated at the end of each phase. ✓ = on the system, ◐ = partly, ✗ = not yet.

| Screen | Tokens | Record anatomy | Labels, colour, chips | Audited (phone, zoom, contrast, motion) |
| --- | --- | --- | --- | --- |
| Home / desk | ✓ | – | ✓ | ✓ |
| Library index / Source detail | ✓ | ✗ header only | ✓ | ✓ |
| Annotations index / detail | ✓ | ✓ | ✓ | ✓ |
| Works index / editor | ✓ | ✗ editor keeps its own chrome | ✓ | ✓ |
| Exercises round setup | ✓ | – | ✓ | ✓ |
| Concepts index / detail | ✓ | ✓ | ✓ | ✓ |
| Inquiries index / detail | ✓ | ✓ | ✓ | ✓ |
| Positions index / detail | ✓ | ✓ | ✓ | ✓ |
| Praxis index / detail | ✓ | ✓ | ✓ | ✓ |
| Commitments (`/goals`) | ✓ | ✓ one commitment opens as a record | ✓ | ✓ |
| Exercises | ✓ | – | ✓ | ✓ |
| Atlas | ✓ | – | ✓ | ✓ |
| Evolution | ✓ | – | ✓ | ✓ |
| Context desk | ✓ | – | ✓ | ✓ |
| Profile / Settings | ✓ | – | ✓ | ✓ |
| Shell / nav / Loop dock | ✓ | – | ✓ | ✓ |

### What is deliberately still open

1. **Source and Work details** keep their own chrome. A source is read and
   annotated and a work is written in, so neither is a record with a path of
   stops; folding them into the record anatomy would cost more than it buys.
   Their headers and controls are on the system.
2. **Commitments stays its own page.** The handoff asked for it to fold into
   Praxis. It already sits under Implement in the nav and shares the Praxis
   method picker, and one open commitment now reads as a record — back link,
   kind and status, a path of named stops — but the Say/Do bridge is a
   distinct surface, and moving the data would change where a person's
   commitments live: a decision to take with the user, not for them.
4. **Praxis and commitments have no thinking-tools band.** Inquiry, position
   and concept each had instruments filed in their footer; a practice has
   none to promote, and inventing some to fill the shape would be decoration.
   The band appears where there is a real tool for it.
3. **188 raw `<button>`s remain.** They are table rows, canvas handles and
   list items: things that are pressable but are not buttons in the design
   sense. A primitive for them would be a wrapper, not a control.

### Counts, rechecked after phase 5

| Measure | At audit | Now | Target |
| --- | --- | --- | --- |
| Tailwind palette classes | 66 | **0** | 0 ✓ |
| hand-written label recipes | 12 recipes, 563 uses | **0** (902 uses of `.noesis-eyebrow`, 44 of `.noesis-figure`) | one label, one figure ✓ |
| hex literals in TSX | 80 | 62 | all are picker values, paper or export backgrounds (below) ✓ |
| `window.confirm` | 3 | **0** | every confirmation is `ConfirmActionDialog` ✓ |
| `WorkbenchFlow` (numbered rings) | 4 pages | **0** (deleted) | ✓ |
| tab implementations | 4 | 2 (`WorkspaceTabs` for views, `ui/tabs`) | 2, by purpose ✓ |
| raw `<button>` | 200 | 188 | the rest are table rows, canvas handles and list items, not controls a primitive covers |
| targets below 24px | several (16px checkboxes, 22px row links) | **0** | 24px everywhere, 44px on phones ✓ |

### Accessibility pass

Checked on every index page and on the Inquiry, Position, Concept and
Annotation details:

- **Phone (390px):** no sideways scroll anywhere; no pressable target under
  24px, and buttons, selects and checkboxes reach 44px.
- **200% zoom (700px viewport):** no sideways scroll, no clipped controls.
- **Reduced motion:** all transitions collapse to zero.
- **High contrast:** was silently broken — the prototype skin sets its palette
  through `:root[data-theme]`, which outranks `.high-contrast`, so the
  contrast surfaces never applied. Restated at a winning specificity for both
  light and dark, with stronger borders and darker status colours.

**The hex that stays, and why.** Three kinds of literal colour are not design
tokens and should not become them:

1. **Colours a person picks** — the Atlas node and line swatches, the page
   swatches in Appearance, the pen, text and highlight defaults in Works.
   These are stored on the workspace as data and must stay the same colour in
   every theme, so a token would be wrong.
2. **Export backgrounds** — an exported image or PDF is white whatever theme
   the app is in.
3. **Paper** — the sheet a Work is written on (white, warm, sepia, dark) is a
   writer's choice, so it now has its own `--paper-*` tokens rather than
   borrowing the status or stage palettes.

Artifact figures add literals of their own, for the same reasons: the six inks
and the default tones (chosen or stored), the pale star cores and connection
lines in `ArtifactFigure`, and the night ground of the shared visitor page, the
poster and the map export, which look the same in every theme.

Everything else that was a literal is now a token: brand (`--brand-paper`,
`--brand-mark`), the Atlas sky (`--canvas-sky`), and the semantic statuses.
`cssColor()` in `src/lib/css-color.ts` reads a token for canvas and SVG, so
those surfaces follow the theme too.

## 7. Map pages and Artifact figures

### One frame for Atlas and Artifacts

`src/components/shared/MapPageFrame.tsx` holds the header and actions, section
tabs, map search, Map tools, full screen and the place of the map. Both pages
must keep using it: change the frame there, never in one page. The map controls
are shared too (`TerritoryMapControls`).

With a dev server on 9002, `node scripts/check-map-page-match.mjs [baseUrl]`
compares the two pages within 1px, desktop and phone, light and dark.
Playwright is not a dependency of this project: the script uses the one
installed on the machine.

### Figures

An Artifact is drawn from its own records (`src/lib/artifact-figure.ts`, one
drawing per figure in `artifact-figures/`). Each record is one lit part and one
star, up to 24.

| Record | Owl | Key | Ship |
| --- | --- | --- | --- |
| Concept | wing feather | bow petal | sail |
| Position | breast plate | tooth | hull shield |
| Inquiry | eye | keyhole | pennant |
| Praxis | tail feather | shaft collar | oar |
| Source | branch leaf | ribbon | wave |
| Work | crown plume | crown finial | figurehead |
| Annotation | star overhead | star overhead | gull |

- A connected part grows up to 35% longer and gains a band per connection, to four.
- Posture comes from a one-way hash of the Artifact's ID, never its name.
  Nothing is random: the same Artifact draws the same everywhere.
- The main star is the chosen record, else the most connected; ties go to the
  one added first.
- The person chooses: figure (else suggested by the most common record kind),
  ink (six, else by that kind), main star, line (fine or bold) and the poster's
  frame (plain, double rule or ring).
- Where stars crowd, map icons shrink, and the smallest are plain dots. The side
  panel lists every record.
- `crescentMode`, `base`, `rings`, `core` and node positions are stored, not drawn.

`node scripts/figure-sheet.mjs <owl|key|ship> --out sheet.png` draws a figure at
the counts it is judged at.

### Sharing privacy

A record a visitor cannot read is private, whatever the reason. In a **whole
figure** it keeps only its kind, its place in the figure and whether it was
chosen as the main star: no title, text, ID, link or connection count, and a key
such as `private-1`. Connections that touch it leave no trace. **Public records
only** removes it before anything is worked out. The Artifact's ID is never
sent. The rule is enforced on the server (`publicFigure` in
`src/lib/product-sharing.ts`). Links published before figures were shared keep
the form they had.
