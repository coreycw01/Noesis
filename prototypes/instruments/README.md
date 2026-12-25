# Instrument masters (awaiting approval)

`masters.js` holds one drawing for every instrument in the Thinking Room, plus one for video. Nothing in the app uses it yet; the room still ships the original art.

    Noesis.svg('caliper', { p: 0.34 })   // p runs 0..1: rest, act, settle. Leave it out for the resting pose.

Names: `turntable` (the order trap), `veil`, `ship`, `telescope`, `iceberg`, `ladder`, `caliper`, `dice`, `wheels` (the loop), `fuses`, `dominoes`, `rulebox`, `bridge`, `sieve`, `crucible`, `chairs`, `dolls` (two thirds of the average). `bowls` is for video only.

Options for every instrument:

- `night`: light outline, for dark backgrounds. Pale faces keep dark marks.
- `icon`: heavier ink, fine detail removed. Use at 96 px and below.
- `ink`: outline width in canvas units. In the room, use `2000 / size` so it matches its neighbours.
- `shadow: false`: no ground shadow, for transparent video compositing.
- `uid`: a unique string when several drawings share a page, so clip paths don't collide.

Options for one instrument:

- `caliper`: `way: 'down' | 'up' | 'side'`, `jaw` (length, default 308), `say` (the text being measured).
- `turntable`: `answer: 1` shows a verdict on the amber case that flips once it comes second.
- `ship`: burgundy parts are old, tan parts are new. The outline never changes.
- `sieve`: 12 go in looking alike, 11 white drop through, 1 stays and only turns red at the second check. Matches the game's 9 in 108. Keep that count.
- `chairs`: `people: 1` for the plain moving figure, `sitter` (markup drawn between chair back and near arm; a 600-unit seated figure scaled by .88, feet at y 940, left edge at x 570 for the blue chair), `spread`, `bubble`, `quiet: 'red' | 'blue' | 'both'`.
- `bowls`: `hand: 1`, `from: 'hot' | 'cold' | 'both'`.

Rules the masters follow: 1000 x 1000 canvas, longest side about 900, outline 10.5 (1.17% of the longest side), flat fills, seen straight on, one ground line, one moving part that performs the method, thin quiet detail (studs, grain, screws) that disappears in icons. The caliper is always silver.

Change a drawing here, not in a copy.
