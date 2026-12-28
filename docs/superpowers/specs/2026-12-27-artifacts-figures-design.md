# Artifacts: Atlas's twin, with figures grown from records

Status: approved by Corey on 2026-12-27, with whole figures on shared links.
Reference: `prototypes/artifact-figures/index.html`, a throwaway test on sample data. It was removed once the figures were built and is in git history.

## Why

Corey wants an Artifact to be something a person is proud to show: "look at that, I made this." Today the page is laid out differently from Atlas, zooming only enlarges a crescent, every new Artifact starts as the same shape, and there is no way to share one from the app.

What Corey asked for:

- The page matches Atlas one-to-one. You should not know which page you are on until you look at the nodes.
- The Artifact is the constellation. Its records are the shining, connected stars.
- Each zoom level shows something new.
- Creation has rules and choices, so results look composed and never random.
- Pictures alone are not unique, so two people who pick the same one must get different results.

## Goals

1. Header, tabs, search, Map tools, Evolution, Share, map frame, zoom levels, map controls and side panel sit where Atlas has them.
2. Three zoom levels, each adding information.
3. A figure is drawn from the records and connections inside it. The same Artifact always draws the same way.
4. A person can make an Artifact, choose its look, and share it as an image or a link.

## Not in this work

- No change to how Atlas looks or behaves.
- No figures drawn by users, no uploaded art, no AI-generated art.
- No new record types, and no promoting Artifact connections into Atlas.
- No change to which records may be public.

It fails if two owls look like the same stamp, if a figure looks clumsy at any record count, or if a private record's title or text leaks.

## 1. The page

| Place | Atlas | Artifacts |
|---|---|---|
| Top right | Evolution, Share | Evolution, Share |
| Tabs | Map, Regions, Connections, Review | Map, Skies, Connections, Shelf |
| Search | Concepts | Artifact names and the records inside them |
| Map tools | Sources, New concept, timeline | New artifact first, then sort and pinned only |
| Zoom levels | Regions, Concepts, Records | Constellations, Artifact, Records |
| Side panel | Nothing selected / selection / What the map means | Same three states, with "What the figures mean" |
| Map controls | − + recentre, export, full screen | Identical |

- The map uses Atlas's background. The blue panel and the page's own starfield go away.
- **Skies** are today's groups, such as "Discipline" and "Selfhood". They are currently called constellations, but that word now means one Artifact. A sky shows as a quiet label behind its Artifacts. Moving Artifacts and renaming groups still work.
- **Connections** lists every connection written across all Artifacts, with its explanation, and flags any that point to a missing record.
- **Shelf** is today's shelf, including pins, drawn with the new figures.
- Creating must stay easy to find, so New artifact also appears in the side panel when nothing is selected, on Shelf, and in the empty state.
- Opening an Artifact goes to the Artifact zoom level with its details in the side panel: records, Edit, Poster and Share. The separate plate screen is removed.

## 2. Zoom levels

| Level | Shows |
|---|---|
| Constellations | Up to nine main stars per Artifact, bright and joined by lines. Other records are faint. Name and record count below. |
| Artifact | The figure fades in behind the stars. Every record has its icon, and its name where there is room. The person's own connections appear as dotted lines. |
| Records | Cards open beside the stars: kind, title, text, and why it connects. On phones, one card sits at the bottom. |

Main stars are the records with the most connections. Ties go to the order they were added.

Zoom stays continuous and the three names are places to jump to. Labels never cover an icon, and a label with no room is left out until you zoom or select. Closest zoom stops where cards are readable, so there is never an empty screen.

## 3. Figures

The person picks the figure. Each kind of record builds one part of it.

| | Owl | Key | Ship | Tree | Lantern | Mountain |
|---|---|---|---|---|---|---|
| Concepts | Wing feathers | Bow petals | Sails | Branches | Panes | Ridges |
| Positions | Breast plates | Teeth | Hull shields | Roots | Base stones | Summit cairns |
| Inquiries | Eyes | Keyhole | Pennants | Fruit | Flames | Caves |
| Praxis | Tail feathers | Shaft collars | Oars | Trunk rings | Handle links | Path steps |
| Sources | Branch leaves | Ribbons | Waves | Ground plants | Hanging cords | Streams |
| Works | Crown plumes | Crown finials | Figurehead | Blossoms | Roof finials | Flags |
| Annotations | Star overhead | Star overhead | Gulls | Birds | Moths | Clouds |

Owl, Key and Ship are proven in the test. Ship needs a clearer outline at the far level. Tree, Lantern and Mountain are new. Each ships only when it passes the drawing check below, so the first release could have fewer than six.

### Rules everyone gets

- One lit part and one star per record. Parts without a record are faint, so a figure with three records still reads.
- The body, spacing, line weights, icons and placement are fixed. Nothing is dragged into place.
- 24 records remains the limit.

### What makes one unique

1. **Records:** how many of each kind decides which parts exist.
2. **Connections:** a connected record's part grows longer, up to 35%, and gains one engraved band per connection, up to four. Dotted lines join the pair.
3. **Posture:** wing lift, proportions and tilt come from the Artifact's permanent ID. In the test they came from the name, which meant renaming redrew the animal. That is fixed here.
4. **Choices:** the settings below.

Two Artifacts with matching counts and no connections differ only in posture and chosen look. That is the floor, and the drawing check covers it.

### What the person chooses

- **Figure:** one of the set.
- **Ink:** the six existing inks.
- **Main star:** any record inside. Left alone, it is the most connected one.
- **Line:** fine or bold.
- **Frame:** for the poster: plain, double rule, or ring.

### Drawing check

Every figure is reviewed as a sheet at 0, 1, 3, 9, 15 and 24 records, at all three zoom levels, plus lopsided cases such as 24 of one kind. Two Artifacts with identical counts are shown side by side. Corey approves each figure's sheet before it ships.

## 4. Making one

The editor keeps its two columns: choices and records on one side, the live figure on the other.

1. Name it and pick a figure.
2. Add records. Each new part draws itself in, and the picker says what it will become: "Adds a wing feather".
3. Connect records and say why.
4. Choose ink, main star, line and frame.
5. Save, then make a poster or share it.

The old crescent, freeform, layout, base shape, ring and centre-mark controls are removed.

## 5. Sharing

**Poster.** A portrait image, 1080 × 1350 drawn at double size, with the figure, name, record tally, frame and Noesis mark. It is made in the browser and includes no record titles. The poster's fonts must be embedded, because an exported image cannot load web fonts.

**Link.** The server can already publish, preview and revoke an Artifact link, but no screen uses it. This adds that screen, following Atlas's share panel: choose, preview exactly what a visitor sees, publish, revoke.

Only Concepts and published Works can be public today, and that stays. So most figures contain records a visitor may not read. The owner chooses:

- **Whole figure (default, approved by Corey):** private records keep their star and body part, with no title, text, link or ID. A visitor can work out how many private records of each kind there are.
- **Public records only:** the figure is drawn from public records alone.

The preview states this in plain words, for example "Visitors can tell there are 3 private Inquiries, but not what they say." Corey approved this on 2026-12-27. It replaces the December 10 handoff's rule that public counts reflect only public data, for Artifacts only.

The visitor page draws the same figure with the owner's look. Dragging, zooming and reading public records work as they do for the owner.

## 6. Data

- `look` gains optional `figure`, `mainStar` and `frame`. `ink` and `line` stay. Stored `geometric` shows as fine and `organic` as bold.
- `mainStar` must name a record in the Artifact. Removing that record clears it.
- Old fields (`crescentMode`, `base`, `rings`, `core`, node positions) stay valid and stored but are no longer drawn. No migration, and going back is safe.
- An Artifact with no figure is shown one picked from its most common record kind. It is saved only when the person edits.
- The Artifact list currently leaves out `look`, so a chosen ink is missing on the map after a reload. The list must return it.
- The public version gains figure, ink, line, frame, a one-way posture seed and, for whole figures, anonymous parts. It never includes private record IDs or the Artifact's ID.

## Approaches considered

**Page layout**

- Copy Atlas's markup: quick, but the two pages drift apart again, which is today's problem.
- **Shared page frame used by both (chosen):** one source for header, tabs, tools and panel positions. It touches Atlas, so Atlas is compared before and after.
- Run Artifacts inside the Atlas canvas: too much coupling in a file that is already 1,500 lines.

**Figures**

- Fixed pictures: recognisable, but everyone's owl is the same. Corey ruled this out.
- Abstract emblems: varied, but close to today's "basic shapes".
- **Pictures grown from records (chosen direction after the test):** recognisable and personal. Costs more drawing work per figure.

**Drawing method**

- Canvas, as Atlas uses: fast, but posters, thumbnails and the visitor page would need a second version.
- **SVG with HTML labels (chosen):** one drawing serves the map, shelf, editor, poster and visitor page. Detailed parts are only added for figures on screen and close enough to see.

## Build order

Each stage can ship on its own.

1. **Page match.** Shared frame, tabs, search, Evolution, side panel. Share joins its spot in stage 4.
2. **Figures and zoom.** Owl, Key and Ship, the three levels, shelf and map export, and the list fix.
3. **Editor.** New choices, live drawing, old controls removed.
4. **Sharing.** Poster, share panel, visitor page.
5. **More figures.** Tree, Lantern, Mountain, one at a time.

## How we know it works

- Header, tabs, action buttons, map frame, zoom levels and controls measure within 1px of Atlas on desktop and phone, in light and dark. Atlas itself is unchanged.
- The same Artifact draws identically every time. Renaming does not change it. Adding a record or connection does.
- Every record has exactly one star at every count from 0 to 24, and no two stars sit closer than an icon's width at the Artifact level on desktop.
- The map stays smooth when dragging with 50 Artifacts of 24 records.
- Old Artifacts open, save and keep their records and connections.
- Public data is checked directly for private titles, text and IDs, in both share modes and after revoking.
- Keyboard, touch, pinch and reduced motion all work. Every record is reachable from a list in the side panel.

## Calls made here, for Corey to check

- Groups are renamed Skies.
- Shelf takes the fourth tab in place of Atlas's Review.
- Hand-placing records goes away. Saved positions are kept but not used.
- The separate plate screen goes away.
- Posture follows the Artifact's ID, never its name.

## Left to the builder

Component and file boundaries, exact curves, animation timing within the app's motion settings, and wording of small labels.
