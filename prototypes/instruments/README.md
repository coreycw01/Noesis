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
- `ship`: every part changes to its own colour: burgundy planks become twice as many narrow tan ones, the flag goes red to blue, the sails white to black. The outline and size never change.
- `veil` `pin: 1`: pins the rule to one curtain while it is half open, so it doesn't read as plain curtains. For the room.
- `caliper` `tally: { left, total, count }`: for the Concepts page. One blank block per word kept, jaws closed on the last. Slide `left` for motion and pass the true number as `count`. Use with `way: 'up'` and a short `jaw`.
- `sieve`: 36 go in, 33 white drop through, 3 red stay. The red ones are red all along, buried under the white pile until it sifts away. That is the game's 9 in 108 at a third of the size. Keep the 1 in 12 ratio.
- `chairs`: `people: 1` for the plain figure, who flips into the other chair in play (nobody walks). `flip: dir => markup` does the same with a drawn character (`dir` 1 is the red chair, -1 the blue). `sitter` (markup drawn between chair back and near arm; a 600-unit seated figure scaled by .88, feet at y 940, left edge at x 570 for the blue chair), `spread`, `bubble`, `quiet: 'red' | 'blue' | 'both'`.
- `bowls`: `hand: 1`, `from: 'hot' | 'cold' | 'both'`.

What a few of them mean, so they don't drift:

- `telescope` is the experience machine. A painted slide with a perfect star covers the lens. It swings off, and the real star is smaller.
- `wheels` is a feedback loop. `+` is an open belt and keeps the direction, `−` is a crossed belt and flips it. Two flips cancel, so the push comes back the same way and each lap is stronger.
- `dice` land on one particular answer (a child, a single coin, night), not on the category.
- `rulebox` costs a coin per test, and the rule stays locked.

Rules the masters follow: 1000 x 1000 canvas, longest side about 900, outline 10.5 (1.17% of the longest side), flat fills, seen straight on, one ground line, one moving part that performs the method, thin quiet detail (studs, grain, screws) that disappears in icons. The caliper is always silver.

Change a drawing here, not in a copy.
