# Bringing the prototypes into the app: review and plan

Nothing in `src/` has been changed. This is the review of the running app and the plan for what
would change, for Corey to approve before any code is touched.

**How it was checked:** the demo workspace ran locally with `next dev` at 1440×900 and 390×844, on
My Desk, Positions, Inquiries, Thinking Room, Practices, Evolution and Concepts. There were no page
errors. The prototypes it was compared against:
- `prototypes/theme-on-real/desk.html`: the theme, leaf slips and instrument plates
- `prototypes/noesis-positions-and-room.html`: the desk with the collections as drawers
- `prototypes/thinking-room/`: the room and its 17 instruments

## Review of the live app

### Must fix

1. **No page title on phones.** At 390 wide, every page (seen on My Desk and Positions) starts with
   the demo bar and then the content. There is no page name and no logo; only the bottom bar shows
   where you are.
   - *Fix:* a compact header that stays at the top: the page name in its kind colour, plus the
     page's main action. This would be a `compact` mode of `components/shared/PageHeader.tsx`, so
     every page gets it from one place.
2. **Floating buttons cover content on phones.** On My Desk, two round buttons sit on top of the
   "Think on this" card.
   - *Fix:* keep one floating button (Start) and pad the page so the last card scrolls clear of it.

### Should fix

3. **Every page has a different header.**
   - My Desk: focus chips, with Start low on the right.
   - Positions: kind tags, a stats line, two buttons, then a tab row.
   - Thinking Room: kind tags and no action.
   - Evolution: three layers of navigation (a centred segmented control, then underline tabs, then
     a "Show" dropdown) before the filter bar.

   *Fix:* one header for every page, in this order: title, one line of purpose, kind mark, an
   optional stats line, one main action at top right, and at most one row of tabs. On Evolution,
   Timeline/Compare and "Show" move into the filter bar.
4. **The same action gets different buttons.**
   - "Log today" is solid green on Practices and outlined on My Desk.
   - The main button takes the page colour on some pages and the accent on others.
   - The code has 668 `<Button>`s across seven variants, plus 218 plain `<button>`s.

   *Fix:* four button roles:
   - main: one per view, in the accent colour
   - secondary: outlined
   - quiet: text only
   - danger

   Map the existing variants onto these roles in `components/ui/button.tsx` and don't edit each
   call site by hand. "Log today" becomes the same button everywhere.
5. **The Thinking Room page is a ring of seven circles**, which doesn't match what we built.
   - *Fix:* the room (phase 4 below).
6. **Small labels are in spaced-out capitals almost everywhere**: "MEASURED JUDGMENT", "CONFIDENCE
   MISMATCH", and tags like "TRUTH". This slows reading and makes everything look equally loud.
   - *Fix:* sentence case at the same size, and keep capitals only for the kind mark in the header.

### Nice to have

7. Evolution's date filters show the browser's "mm/dd/yyyy" boxes. Use the app's own calendar
   popover, which is already in `components/ui/calendar.tsx`.
8. Motion is per page (`motion.css`) and doesn't share timings. Use one set of timings for the whole
   app:
   - 160 ms for small feedback
   - 240 ms for panels
   - 620 ms for the one big moment on a page, like the room's walk-in or the crucible's pour

   All of it follows reduced motion.

## The plan, in order

Each phase can ship on its own, so a problem in one doesn't hold up or break the others. After every
phase:
- run `typecheck`, `lint` and `test:logic`
- click through the demo routes in a browser at desktop and phone width
- compare screenshots before and after

### Phase 1: theme (from `theme-on-real`)

- **Theme:** Noesis Day and Night, with the accent the person chooses. This is changes to variables
  only, in `tokens.css` and `theme.css`.
- **Page colour:** stays tied to where you are in the loop and doesn't follow the accent.
- **Wordmark:** the heavier one.
- **Background:** the quiet place behind the app.
- **Cards:**
  - inquiry and position cards become instrument plates (ink outline, two screws)
  - desk notes become leaves (faint ruled lines and a soft lift, with no colour fill and no curl)

**Workflow risk:** low, because no markup or data changes.

### Phase 2: one structure (headers, buttons, phone)

- One `PageHeader` for every page, with a compact version on phones (fixes 1 and 3).
- Four button roles (fix 4).
- One floating button on phones (fix 2).
- Sentence-case labels (fix 6).
- Shared motion timings (fix 8).

**Workflow risk:** medium, because it touches many pages. It is done through the shared components
so each page's own logic stays as it is. Every page is checked in the browser before and after.

### Phase 3: My Desk (live data, prototype design)

The data stays exactly what My Desk shows today: the same hooks and the same records. Only how it
looks changes.

- **Leaves:** "Measured judgment" items and "Think on this" become leaves set down on the desk.
- **Drawers:** a row of drawers for the seven collections (Sources, Concepts, Questions, Positions,
  Practices, Works, Evolution). Each shows its live count and opens that page.
- **Set out for today:** a shelf with the instruments your records point at, using real numbers in
  place of the prototype's made-up lines, for example:
  - "Your definition of courage has grown to 48 words" comes from the concept's real length
  - "A position is flaring 22 points past its grounds" comes from the existing `positionHeat`

  Each instrument opens in the Thinking Room.
- **Practice check-in and commitments:** unchanged in behaviour, restyled.

**Workflow risk:** low to medium. Every current action on the desk stays, in the same order of
importance.

### Phase 4: the Thinking Room (replaces the ring at `/exercises`)

- **How it gets into the app:** the room goes in as it is, as a static page at
  `public/thinking-room/` shown inside the Thinking Room page.
  - *Why:* it is about 390 KB of tested vanilla code with its own styles. Showing it in a frame
    keeps its styles and scripts from touching the rest of the app.
  - *The tradeoff:* the frame has to pass a few things across (below). Rewriting the room in React
    would take weeks and could break the instruments that work today. That rewrite can come later,
    one instrument at a time.
- **What gets passed between the app and the room:**
  - Day/Night and the accent go into the room.
  - Noesis calls go through the app's existing `/api/contextual-ai` route, with the person's sign-in
    and usage limits. They replace the artifact-only `claude.use('sample')`.
  - "Put it in the drawer" saves the line to the person's workspace, not to the browser's storage.
- **Saving kept lines:** this needs a place to store them.
  - *Option A (recommended):* save each line as a My Desk leaf, so it shows up on the desk the
    next day. If no existing record type fits, this needs one new Firestore collection, with rules
    and an emulator test.
  - *Option B:* keep lines on the device only, as the prototype does now. Nothing in the database
    changes, but the lines don't follow the person across devices.
- **Nothing is removed.**
  - The existing games stay reachable from the room, through the drawer of the collection they use:
    match the term, fill the blanks, guess the collection, build the argument, spot the objection,
    the field games and the annotation game.
  - The Crucible at `positions/[id]/crucible` stays the real one, and the room's crucible links to
    it for your own positions.
- **Play records:** these stay artifact-only. They were for testing with outside people, and the
  app has its own analytics decisions to make.

## Before starting: two weak spots in the request

- **Doing everything in one pass is the riskiest way to do it.** It means one large change across
  dozens of files where a broken workflow is hard to trace back. The four phases above get the same
  result with a checkpoint after each.
- **The theme and the structure come before the desk and the room.** If the room goes in first, it
  gets restyled twice.
