# Instrument masters (pilot, awaiting approval)

`masters.js` holds one drawing each for the caliper, Two chairs and the order trap (three bowls). Nothing in the app uses it yet; the Thinking Room still ships the original art.

    Noesis.svg('caliper', { p: 0.34 })            // p runs 0..1: rest, act, settle
    Noesis.svg('chairs', { people: 1, p: 1 })     // someone sitting in the other chair
    Noesis.svg('bowls', { hand: 1, from: 'both', p: 1 }) // 'hot', 'cold' or 'both'

Options for every instrument:

- `night`: light outline, for dark backgrounds. Pale faces keep dark marks.
- `icon`: heavier ink, fine detail removed. Use at 96 px and below.
- `ink`: outline width in canvas units. In the room, use `2000 / size` so it matches its neighbours.
- `shadow: false`: no ground shadow, for transparent video compositing.

Rules the masters follow: 1000 x 1000 canvas, longest side about 900, outline 10.5 (1.17% of the longest side), flat fills, seen straight on, one ground line, one moving part that performs the method. The caliper is always silver.

Change a drawing here, not in a copy.
