# Thinking instruments: audit

I played all 16 instruments in `Noesis_thinking_instruments.html` as a first-time user and read how each one works. Every instrument was judged against the same tests:

- **Five-minute test:** someone who has never seen it understands it and finishes a round in under 5 minutes, without reading first.
- **Reason to exist:** it trains something real, and Noesis is a better home for it than a quiz site.
- **Instrument, not form:** you work an object, and the object gives something back that you couldn't have predicted.

The instruments are prototypes and none are in the app yet. `src/` has the Thought Games, the Crucible and the field games, but none of these 16.

---

## The short version

| Verdict | Instruments |
|---|---|
| **Strong, polish only** | Rule box, Sieve, Two thirds, Order trap, Loop gears, Caliper |
| **Good idea, fix the interaction** | Ship, Analogy bridge, Ladder, Iceberg, Veil, Machine |
| **Too much like a form, rework** | Fuse box, Two chairs, Three dice |
| **Fold into another** | Valves go inside the Fuse box (already decided) |

Cut: nothing. Each one trains something different. Three of them just need a payoff.

---

## What's wrong across all of them (fix once, fixes everything)

1. **You read before you play.** Each instrument opens with a description, then instructions, then "Trains", then "Reach for it when". That's about 120 words before your first move, and it's the main thing threatening the five-minute goal. Fix: one line saying what you'll do, and the object ready to touch. The rest goes behind "What is this?". *Done in the room prototype.*
2. **Instructions describe controls the object should make obvious.** "Tap a card, then the rung" means the card doesn't look draggable. If an instruction explains a control, the control is wrong. *Fixed for the Ladder and Iceberg (drag), and for the Ship (sweep across the hull).*
3. **Disabled grey buttons with no reason.** "Check", "Walk across" and "Pull the cord" sit grey until you've done something, and nothing says what. Fix: the button says what's missing ("Place 2 more cards").
4. **The five beats are promised but only two instruments run them.** Your research page says every game runs: commit → predict the crowd → reveal → name it → carry it out. Only the Order trap and Two thirds predict the crowd. The Sieve, Rule box and Veil all have data that could support it.
5. **"Carry it out" goes nowhere.** Every instrument ends on a good question about your week ("Where this week did one detail change how you judged someone?"), then nothing happens. In Noesis the answer should save as an annotation linked to whatever it's about, with one tap. That's the whole reason these live in Noesis rather than on a puzzle site.
6. **No "Show me one" level.** Your own research says every instrument should offer three levels of help: Ask → Show me one → Walk me through. None do yet. The three that stall people most are Two chairs, Three dice and the Fuse box, because each is an empty box.
7. **Feedback is text, not the object.** The best moments are when the object reacts: the bridge planks fall, the sieve pours, the veil lifts. Where an instrument ends in a paragraph instead (Valves, Fuse box, Dice, Chairs), it feels like a form.

---

## Each instrument

### The caliper · Define · Strong
- **Purpose:** squeeze a definition from 40 words down to one word, and see which words survive every cut.
- **Why it's in Noesis:** Concepts is a whole collection, and most people can't define their own key words. It feeds straight into Concept Test Bench.
- **How it helps:** it shows you the centre of what you mean. Test cases that flip sides as you cut show where a shorter version quietly changed the idea.
- **Strengths:** the best metaphor of the set: closing the jaw *is* shortening. The counter (32 / 40) and the jaw refusing to close until your version fits are tactile and fair.
- **Weaknesses:**
  - Eight buttons before you start (3 words, your own word, two modes, open, close a notch).
  - The default is "Noesis's versions", so your first experience is watching, not doing.
  - The test-case flip logic is the smartest part, but it only appears in "Write my own".
- **Fixes:**
  - Start on one of the user's own concepts, from the desk ("courage has grown to 48 words"), in Write mode.
  - Hide "Noesis's versions" behind "Show me one".
  - Drop "Open fully" and "Close a notch"; the jaw is the control.
- **Five-minute test:** passes with Noesis's versions (1 min). Write mode is about 4 min, which is fine.

### The rule box · Question · Strong
- **Purpose:** crack a hidden number rule. The skill it trains is testing sets you expect to fail.
- **Why it's in Noesis:** it's the core habit for Inquiry: trying to break your answer, not confirm it.
- **How it helps:** the ending tells you whether you ever ran a test you expected to fail. That lands harder than any lecture on confirmation bias.
- **Strengths:**
  - Real right answers, three levels and a 30-rule library, so it stays replayable.
  - The proof round (six sets you must judge correctly) stops lucky guesses.
  - Backed by real research (Wason; the NYT's 78% stat).
- **Weaknesses:**
  - Too much hardware on the first screen: three drums, two lamps, an "I expect" switch, a lever and ten coins. The expect switch isn't explained by the object.
  - "Show me the rule" sits right next to the start, inviting a give-up.
- **Fixes:**
  - On a first visit, hide the expect switch until test 3, then introduce it ("Before you pull, what do you expect?").
  - Move "Show me the rule" into the coin tray, available once the coins run out.
  - Add a crowd prediction at the end: "What share of players never saw a no?"
- **Five-minute test:** about 5 min at level 1. Passes, just.

### Two thirds of the average · Encounter · Strong
- **Purpose:** pick a number, guess the crowd's average, then turn the crank to see how many steps of "they'll think that too" you took.
- **Why it's in Noesis:** modelling other minds is a thinking skill most apps ignore.
- **How it helps:** it shows your level of reasoning about other people, as a number.
- **Strengths:**
  - Commit and predict both happen. The gears explain the ratio physically.
  - The real Politiken data (19,196 players) makes the reveal honest.
- **Weaknesses:**
  - Two drums in a row (your pick, then your guess) look identical, so people mix them up.
  - The crank reveals the steps as a text list, not on the dial.
- **Fixes:**
  - Make the guess a pin you drop on the dial, not a second drum.
  - Each crank turn moves the needle and leaves a tick on the dial, so the steps are visible marks.
- **Five-minute test:** passes, about 2 min.

### The order trap · Claim · Strong
- **Purpose:** judge two moral cases that differ in one detail, guess how the crowd judged them, then defend any split you made.
- **Why it's in Noesis:** it's the honest test of whether a Position rests on a principle or on framing, which is exactly what Claim is about.
- **How it helps:** it catches a detail, or the order you saw things in, quietly moving your judgement.
- **Strengths:**
  - The best-researched instrument.
  - Order effects are randomised, and the challenge case built to break your split is excellent.
- **Weaknesses:**
  - The longest read of the set: each case is a paragraph, twice, plus the explanations.
  - Loading the crowd into the pans one person at a time is slow.
- **Fixes:**
  - Show both cases side by side for the defence step, so you can see the one detail that differs (highlight it).
  - Drag the crowd number with one gesture (pull the beam down to 7 of 10).
- **Five-minute test:** about 4 min. Passes.

### Loop gears · Enact · Strong (merge with the Iceberg)
- **Purpose:** set each belt open or crossed, turn the first wheel, and see whether the loop feeds itself or settles.
- **Why it's in Noesis:** Practices fail in loops, not single causes.
- **How it helps:** it turns "why does this keep happening" into a shape you can break.
- **Strengths:** turning the wheel and watching it come back with or against itself is the best payoff in the set. Build-my-own makes it personal.
- **Weaknesses:**
  - Belts are toggled with small + badges instead of by touching the belt.
  - The parity rule ("count the crossed belts") is shown before you play, which spoils the discovery.
- **Fixes:**
  - Touch the belt to cross it.
  - Show the parity rule only after the first turn.
  - Feed "Build my own" from a practice that keeps lapsing.
- **Five-minute test:** passes, about 3 min.

### The sieve · Claim · Strong
- **Purpose:** one test flags your laptop. Guess the odds it's faulty, then pour the whole batch through and count.
- **Why it's in Noesis:** base-rate neglect is the main way one striking piece of evidence over-moves a Position.
- **How it helps:** after watching 99 good laptops land in the bin next to 9 faulty ones, it's hard to forget.
- **Strengths:** the reveal *is* the explanation. The drum guess forces a commitment first.
- **Weaknesses:**
  - Only one scenario, so it can't be replayed.
  - The pour is quick, and the count isn't animated into the bin.
- **Fixes:**
  - Add 3 or 4 scenarios (a rumour, a review, a medical test).
  - Count the bin up as they fall.
  - Add "what share of players guessed over 50%?".
- **Five-minute test:** passes, about 2 min.

### The ship · Define · Good, fix the interaction
- **Purpose:** replace planks until it's no longer the same ship, then the old planks come back.
- **Why it's in Noesis:** a Concept's boundaries, and "is it still the same?" questions about jobs, friendships and selves.
- **How it helps:** it shows where you draw lines on things that change gradually.
- **Strengths:** the second act (the old planks rebuilt) is a genuine twist. It checks whether your two answers agree.
- **Weaknesses:**
  - 20 separate taps to replace planks is tedious.
  - Two buttons ("not the same now" and "replace them all") are confusing at the start.
- **Fixes:**
  - Sweep across the hull to replace planks. *Done in the room.*
  - Make "it's not the same ship" a flag you plant on the hull where you stop.
- **Five-minute test:** passes, about 2 min.

### The analogy bridge · Define · Good, fix the interaction
- **Purpose:** judge each plank of a comparison as holding or breaking, then walk across.
- **Why it's in Noesis:** arguments in Sources and Positions often rest on "it's just like…".
- **How it helps:** it trains you to find where a comparison stops working.
- **Strengths:** walking across while wrong planks fall is the right payoff.
- **Weaknesses:**
  - You judge the planks in a list on the left, not on the planks themselves, so the bridge is just decoration while you work.
  - Only one analogy.
- **Fixes:**
  - Tap a plank to mark it as holding or breaking.
  - Let the walker hesitate at a plank you marked wrong before it drops.
  - Pull analogies from the user's own sources, plus a library.
- **Five-minute test:** passes, about 2 min.

### The ladder · Question · Good, fix the interaction
- **Purpose:** sort thoughts onto rungs: what you saw, what you read into it, what you concluded, what you did.
- **Why it's in Noesis:** Annotations mix observation and interpretation constantly.
- **How it helps:** it catches the jump from a fact to a story.
- **Strengths:** "Sam hasn't replied" is relatable, and the after-note ("only the bottom two are facts") is strong.
- **Weaknesses:**
  - Tap-then-tap placement.
  - The rungs are boxes, not a ladder.
  - Only one scenario.
- **Fixes:**
  - Drag to place. *Done in the room.*
  - Draw the rungs as a ladder that you climb as you place.
  - Run it on the user's own annotation: "Put this note on the ladder."
- **Five-minute test:** passes, about 2 min.

### The iceberg · Express · Good, merge with Loop gears
- **Purpose:** sink each thought to its layer: the event, the pattern, the structure and the belief.
- **Why it's in Noesis:** same as Loop gears; together they explain why a practice lapses.
- **Weaknesses:**
  - Same tap-then-tap as the Ladder.
  - On its own it's a sorting exercise with no payoff.
- **Fixes:**
  - Drag. *Done in the room.*
  - After the belief layer, hand the structure to Loop gears ("this setup repeats; turn it into a loop").
- **Five-minute test:** passes, about 2 min.

### The veil · Integrate · Good idea, wrong case
- **Purpose:** choose a rule before you know which of six people you'll be, then see where you stand.
- **Weaknesses:**
  - It uses the trolley footbridge. Your own research notes that famous cases are recalled rather than reasoned about, and the trolley is the most famous of all.
  - The veil is a curtain of lines, and lifting it is the only motion.
- **Fixes:**
  - Use a fairness rule where you could land anywhere: splitting rent among six flatmates, a pay policy, who gets the window seat on a long trip.
  - Show the six people with different stakes, and the veil lifts on you.
  - Keep the 2019 study reference for the trolley as an optional second round.
- **Five-minute test:** passes, about 2 min.

### The machine · Integrate · Good, thin
- **Purpose:** plug in or stay out, then find you're already in.
- **Strengths:** the flip is a real reveal, and the PhilPapers numbers are honest.
- **Weaknesses:** two clicks and a paragraph; it's over before it starts.
- **Fixes:**
  - Predict the crowd before the reveal ("What share of philosophers refused?").
  - End by asking what comfort you're choosing over truth right now, and save the answer as an annotation.
- **Five-minute test:** passes, about 1 min.

### The fuse box · Enact · Rework (absorbs the Valves)
- **Purpose:** your plan has already failed. Pull the two fuses that most likely blew, then write what you'll do this week.
- **Why it's in Noesis:** Practices and commitments. The pre-mortem is one of the few debiasing tools with good evidence.
- **Weaknesses:**
  - Pulling a fuse is satisfying, but then it's two text boxes and no payoff.
  - The plans are generic examples.
- **Fixes:**
  - Run it on the user's real commitment, right after they make it (the desk already sets it out).
  - Each pulled fuse opens a valve below it, showing the knock-on effect (this absorbs the Valves).
  - The "this week I will" line saves as a commitment, and the fuse box checks back in a week: "Did that fuse hold?" That check-in is the payoff.
- **Five-minute test:** passes on time, fails on feeling.

### The valves · Enact · Fold into the Fuse box
- **Weaknesses:** you open valves and read text. There's no commitment, so no surprise.
- **Fix:** as above. If it stays separate, guess the second effect before opening each valve.

### Two chairs · Express · Rework
- **Purpose:** say your side, switch chairs, and answer three questions as the other person.
- **Why it's in Noesis:** steelmanning, before a hard conversation.
- **Weaknesses:**
  - Four empty text boxes in a row: the most form-like instrument. It fails your rule that most instruments are interactive.
  - Nothing checks what you wrote.
- **Fixes:**
  - In their chair, the first answer is chosen from 3 or 4 offered readings of their side, then you edit it. "Show me one" is built in.
  - Back in your own chair, the app shows your first sentence next to theirs and asks what you'd now change. Saving the change updates the Position.
- **Five-minute test:** about 5 min, with a high chance of stalling.

### Three dice · Encounter · Rework (lives on stuck inquiries)
- **Purpose:** throw a viewpoint, a constraint and a time, and look at your problem through all three.
- **Weaknesses:**
  - A random prompt generator. You throw, read three phrases, and there's no next step.
  - The situation picker is a dropdown of examples.
- **Fixes:**
  - Run it on a stuck inquiry.
  - After the throw, one line, "What option appears?", which saves as a new possible answer on that inquiry.
  - Locking a die should feel physical (the die stays put while the others tumble).
- **Five-minute test:** passes on time, fails on payoff.

---

## The Thinking Room

The prototype is at `prototypes/thinking-room/index.html`, built from your instruments file with every instrument's own code intact.

- **You walk through it:** four places (Window, Desk, Workbench, Hearth). Drag the floor, use the arrows or keys, or tap a place name.
- **Instruments are objects where they'd live:**
  - **Window:** the Veil is the curtain, the Dice are on the window seat, the Ship model is on a side table, and the Machine hums in the corner.
  - **Desk:** the Ladder leans on the bookshelf, the Caliper lies on the desk, and the Fuse box and its Valves are on the wall.
  - **Workbench:** Loop gears hang on the pegboard; the Rule box, the Two-thirds gearbox and the Sieve sit on the bench.
  - **Hearth:** the Order trap scale is on the mantel, the Two chairs face each other across the fire, the Iceberg is a glass paperweight, and the Bridge is a model on the low table.
- **The slate** says what's set out for you today and why. Those objects carry a soft pulsing dot.
- **Picking one up:** you walk up to it, the room dims, and the instrument opens with one line of what you'll do. The longer explanation is behind "What is this?".
- **Day and Night:** sun through the window by day; lamp, fire and stars by night.
- **Already fixed in the room:**
  - Reading before playing, for all 16.
  - Drag on the Ladder and Iceberg.
  - Sweep on the Ship.
- **Still to do from this audit:** the per-instrument fixes above, starting with the Fuse box, Two chairs and Three dice, and the "carry it out → save" step for all of them.
