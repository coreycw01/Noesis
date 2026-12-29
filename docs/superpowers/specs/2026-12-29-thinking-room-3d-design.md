# The Thinking Room: 3D, with the nine finished games

Status: approved by Corey on December 29, 2026, and built in `public/thinking-room`.

## Why

The live room still shows 17 older tools plus the Scale, in a flat scene. Nine of them are now full games. The rest are short one-offs that dilute the room. A 3D version with redrawn tools exists only as a mockup.

**Goal:** you turn around in a real-feeling room, and everything you can pick up is a finished game.

## What Corey decided

- The room is 3D.
- It is flat on phones.

## What is proposed here, for Corey to approve or change

- Only the nine finished games stay: Crucible, Ladder, Caliper, Two Chairs, Sieve, Loop, Fuse Box, Bridge, Scale.
- These leave the room: Veil, Ship, Telescope, Iceberg, Dice, Dominoes, Rule Box, Order Trap, Two Thirds. Order Trap can return once it is a full game. Their code stays in `prototypes/thinking-room`.
- The redrawn tools from `prototypes/instruments/masters.js` replace the old drawings, in 3D and flat.
- No characters. The repository is public, so their artwork would be public too.

## Where everything goes

Four of the nine leaving are everything on the Window wall, so the nine games are spread out again.

| Wall | Games | Also there |
|---|---|---|
| Window: compare and choose | Bridge, Scale | the sky, by day or night |
| Desk: your own words | Ladder, Caliper | today's board, the note board, the drawers |
| Workbench: test and take apart | Loop, Fuse Box, Sieve | the tool wall |
| Hearth: other minds, and pressure | Two Chairs, Crucible | the fire |

Corey's change while it was being built: on the Hearth, the fireplace and crucible stand to the left and the two chairs to the right, at an angle, with nothing overlapping.

## How it behaves

- **Computer:** turn with the wall buttons, the arrows or a drag. The view shifts slightly with the mouse.
- **Phone, and any room under 900 px wide:** the same walls and tools, flat, with the walking bar as now. There is no 3D switch on a phone.
- **Choosing a tool** opens its game straight away. Pointing at one plays its short movement. The mockup played the movement on click; the app does not.
- **Motion setting:** Full allows tools to move by themselves and the room to turn. Calm and Hover only never start a tool by themselves. Off cuts straight from wall to wall.
- **Keyboard and screen reader:** every game is a named button in wall order. Moving to one turns the room to it. Closing a game returns to the tool.
- **Today's board** suggests only the nine.
- **If 3D cannot start,** the flat room shows.

## What must not change

- Every line kept earlier stays on the note board and the shelf, including lines from the nine tools that leave, under their old names.
- Lines still held only in a browser are still offered to the shelf.
- The nine games, their saved rounds and their links from other pages.
- The messages between the app and the room, and the frame's security rules.
- No added dependencies.

## Approaches

1. **Bring the mockup's 3D into the existing room page (recommended).** It places the flat drawings in space and stacks them itself. It keeps the hand-drawn look, and the app connection already works. Cost: the mockup is dense code and has to be split into readable parts.
2. **Browser 3D layers (CSS).** Less code, but overlapping pieces can cut through each other. The mockup's own notes give that as the reason it stacks pieces by hand.
3. **A 3D engine such as three.js.** True depth and lighting, but a large new dependency, every tool remodelled, and the drawn look lost.

## What the check found

Checked on the mockup in Chromium, December 29.

- Desktop, 1360 x 850: a typical frame took 17 ms while turning, the slowest 67 ms.
- Phone size, 390 x 844, slowed to a quarter speed: a typical frame also took 17 ms, the slowest 67 ms. Speed was not the problem. The Loop, Fuse Box and chairs were cut off at the edges, which rules 3D out there.
- This was not a real phone.

## Work this needs

1. Readable room source: scene, 3D view, flat view, tools. Remove the leaving tools from the page the app loads.
2. A new drawing of the Scale. It is the only one of the nine with no redrawn version.
3. The new layout on all four walls, day and night, 3D and flat.
4. Opening, focus, motion settings, today's board and old kept lines.
5. Checks: each game opens from both views and returns; old lines still show; keyboard only; phone size; day and night; no page errors; turning stays smooth on desktop.

## Known weak spots

- The Sieve's new drawing shows 36 flagged and 3 real. Compared with its game: the card alert round is 4 real and 40 false, so they tell the same story.
- Real phones, Safari and Firefox need a person to try them.

## Not included

Characters, sound, new games, changes to any game's rules.
