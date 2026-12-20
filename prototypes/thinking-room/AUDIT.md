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

---

## Round 2 (19 December)

### What changed in the room

- **Palette:** day is the app's warm paper, night is the app's graphite, not purple. Instruments carry dark ink, their own material colour and a soft shadow; the room behind them stays pale, so you can tell what's usable.
- **Areas sorted by meaning:**
  - **Window**, questions with nothing written down: the Veil (both curtains, drawing open and shut), the Ship, the Machine.
  - **Desk**, your own records: the Ladder (a library ladder on a rail), the Caliper, the Three dice, the Iceberg, the Fuse box. **The drawers** hold every line you keep.
  - **Workbench**, answers you can check: the Loop gears, the Dominoes, the Rule box, the Bridge, the Sieve.
  - **Hearth**, other minds: the Order trap (an hourglass), the Two chairs (turned to each other), Two thirds. **The Crucible** sits in the fire.
- **Motion:** every instrument does what it does, slowly. On hover it does it properly. Reduced motion turns it all off.
- **Keeping:** every instrument ends with "What will you take from this?" and a button to put the line in the drawer. This closes the audit's biggest gap: nothing you took away was saved.
- **The coloured outline on hover** is the instrument's stage colour (Encounter, Define, Question, Claim, Enact, Express, Review). The tag now says which.
- **Rebuilt:**
  - The **analogy bridge** is a building game.
  - The **valves** are **dominoes**.

### Is there a dev-workspace version to test?

No. None of the 16 instruments exist in the app. The app's Thinking Room (`/exercises`) holds other things:
- the Thought Games (22 kinds of card)
- five quick exercises
- the field games
- the Crucible

So the instruments were tested here, in the room, all opening and playing with no errors. The verdicts on whether each holds up are in the audit above.

### Who would actually use each one

People think differently, so the bar is "strong and has a purpose for someone", not "everyone likes it".

| Instrument | Who reaches for it | Comes back to it? |
|---|---|---|
| Caliper | Definers, writers, anyone whose words sprawl | Yes, with each concept |
| Rule box | Analytical, puzzle people | Yes, if Noesis varies the rule |
| Sieve | Numbers people, worriers about test results | Yes, with fresh cases |
| Two thirds | Game-minded, social thinkers | Only with live crowd data |
| Order trap | Moral reasoners, people who judge cases at work | Yes, with new pairs |
| Loop gears | Systems thinkers, people stuck in a cycle | Yes, run on their own loop |
| Bridge | Explainers, teachers, anyone arguing by comparison | Yes, with Noesis-made pairs |
| Dominoes | Planners, managers setting rules | Yes, on their own rules |
| Fuse box | Planners and doers before a launch | Yes, every plan |
| Ladder, Iceberg | Reflective and emotional processors, journalers | Yes, after hard moments |
| Three dice | People who are stuck, creative thinkers | Yes, if it saves an option |
| Two chairs | Anyone in a disagreement | Yes, per conflict |
| Veil, Ship, Machine | Philosophical, curious people | Rarely, unless tied to their own positions |

**Verdict:** keep all of them. The three Window pieces are one-time experiences unless Noesis connects them to the user's own records, for example linking the Ship to how a position changed in Evolution.

### Noesis AI in the instruments

The aim is that nobody has to invent their own material. Noesis deals it.

| Instrument | What Noesis supplies |
|---|---|
| Caliper | A concept from your records that needs tightening, and its current definition |
| Rule box | A new hidden rule each time, at your level |
| Bridge | A fresh pair of ideas, often from a comparison in one of your positions, with planks that hold, flex and give way |
| Dominoes | One of your own commitments as the rule, with its first and second effects drafted for you to correct |
| Fuse box | Your actual plan, with the likely failure modes |
| Ladder, Iceberg | Cards drawn from what you wrote about a hard moment |
| Three dice | Faces that fit the inquiry you're stuck on |
| Two chairs | The other side's strongest reply, in their voice |
| Order trap, Sieve | New case pairs and scenarios |

**What Noesis must not invent:** crowd numbers. "45% said yes" has to come from a real study or from live player data, never a model.

**Rule for every real-world example Noesis uses:** it says
- why it chose the example
- the history in two or three sentences
- why it matters
- the source, by name

The new bridge shows the pattern. Each pair carries "Why this pair" with dates and citations: Loftus and Palmer 1974, Merkel 2008, Obama 2010, von Neumann 1958, Epstein 2016.

In the app, sources come from a checked library, or the claim is held back. A model's memory alone isn't a source.

### Where today's Thinking Room games go

- **Thought experiment cards** (Ship of Theseus, the experience machine, the veil of ignorance) duplicate the Window instruments. They merge into those.
- **Record-based Thought Games become material for the instruments:**
  - Steelman feeds Two chairs.
  - Why chain feeds the Ladder.
  - Bridge feeds the Analogy bridge.
  - Define it, boundary sort and not-the-same-as feed the Caliper.
  - Tension test feeds the Crucible.
  - Action trade-off feeds the Dominoes.
- **Quick right-answer rounds** go in **a card catalogue**, a library cabinet of small drawers at the end of the workbench. One drawer holds general knowledge, the other your own records:
  - general knowledge: fallacy spotter, who argued it, valid or not, bias check
  - your own records: match the term, fill the blanks, guess the collection, build the argument, spot the objection, source recall, whose words, odd one out
- **The Crucible** is the fire.
- **Assignments**, meaning what Noesis sets for you, go on **the slate**. Three a day, each saying why it's there.

### Still open

- **Box-shaped instruments:** the Machine, the Fuse box, the Rule box, the Sieve and Two thirds all read as boxes. Options are in the reply; whichever are picked, the inside art changes with them.
- **The Order trap inside still uses a scale.** The scale does real work there: yes and no pans, and loading ten people to guess the crowd. Proposed rebuild around the hourglass:
  - You judge case one while the sand runs.
  - It turns, and you judge case two.
  - It turns again and shows how people who saw the other order answered (Schwitzgebel and Cushman's data).
- **Stage name mismatch:** the instruments file says "Integrate", the app says "Review". The room uses Review.

### Round 3 (19 December)
- The order trap's inside is now an hourglass, not a scale. Each case is a measure of sand. When you turn the glass, the first case runs through again and settles under the second. It keeps the same pairs, crowd figures, counter-cases and sources, and adds "Play it the other way round". (`ordertrap-layer.html`)
- Rule box inside: a new layout so the lever never covers the lamps, with numbered steps (set numbers, say what you expect, pull, read the lamp) and the current step lit. (`rulebox-layer.html`)
- Room fixes:
  - Iceberg moved in from the edge; the room scale leaves more margin on narrow screens.
  - The veil's outline now takes in the rod.
  - Loop gears drawn as the instrument's belt wheels.
  - The sieve is now a real sieve over the bin it sorts into.
  - Detailed caliper.
  - Wingback chairs.
  - The rule box lever no longer crosses its lamps.
  - Tools, vise and log basket finished.
- The experience machine is replaced by **the telescope** on the window seat (`scope-layer.html`).
  - Each week it points at a different thought experiment: the experience machine, Mary's room, the ring of Gyges and the Chinese room.
  - You answer the case, then a twist built to test that answer. Your two answers become a statement of what you value, which is charted and dropped into the keep line for your drawers.
  - Every sighting says why it was chosen, where it comes from and its sources.
  - In the app, Noesis would pick each week's sighting from what the person has been thinking about.

### Round 4 (20 December): does each object fit its game?
The test: would someone who knows the object guess what the game asks? Does the game use the object, not just sit beside it?

| Instrument | Object | Fit | Why |
|---|---|---|---|
| Veil | Curtains on a rod | Strong | Rawls's veil of ignorance: you choose a rule while hidden, then the curtains open on your seat. The game now draws curtains that part. |
| Ship | Ship model | Exact | It is the ship of Theseus. |
| Iceberg | Iceberg in a dome | Exact | The iceberg model's own name. The game is now a berg in water, with only the event above the line. |
| Telescope | Telescope at the window | Good | Looking at far-off questions; each answer charts a constellation of what you value. |
| Ladder | Library ladder | Exact | Argyris's ladder of inference. The game has wooden rails and rungs. |
| Caliper | Caliper | Strong | Closing the jaws is cutting a definition shorter, and the scale counts the words. |
| Three dice | Three d12s with symbols | Strong | Chance picks a viewpoint, a limit and a time. The game now uses the same dice, and they land the way thrown dice do. |
| Loop gears | Belt wheels | Exact | An open belt keeps the direction and a crossed belt reverses it, which is how loop signs work. |
| Fuse box | Fuse box | Strong | Pre-mortem: the plan has failed, so find the fuses that blew. |
| Dominoes | Dominoes | Exact | Each effect knocks over the next. |
| Rule box | Box with a lever | Strong | A black box: you only learn the rule by testing it. |
| Bridge | Bridge model | Exact | An analogy carries you across; you walk it to see where it gives. |
| Sieve | Sieve over a bin | Good | The test sieves the batch; what drops through is mostly good laptops. The game is now round and shows them falling. |
| Two thirds | Gearbox, 12 and 18 teeth | Exact | 12 to 18 is 2 to 3; each turn of the crank is one more step of "two thirds of that". |
| Order trap | Hourglass | Good, not exact | Turning the glass reverses the order, which is the real test of an order effect, and the game leans on it ("Play it the other way round"). Weakness: an hourglass also suggests time pressure, which this game doesn't have. |
| Crucible | Pot in the fire | Strong, but no game here | Positions tested by heat. The prototype only describes the app's Crucible; it doesn't play it. |
| Two chairs | Two armchairs | Exact | The empty-chair practice. The room and the game now use the same wingback chairs. |
| Drawers | Drawers | Exact | Where what you keep goes. |

### Round 5 (20 December): every instrument scored on eight categories
Corey's bar: at least 8 out of 10 in every category. These are honest scores after this round's fixes, scored from screenshots at desktop (1440) and phone (390) widths and from playing each one through.

The categories:
- **Fit:** the object and the game are the same idea.
- **Play:** there's a real choice, and a reason to come back.
- **Look:** the inside looks finished and matches the room object.
- **Motion:** what you do visibly changes something.
- **Clarity:** you know where to start.
- **Grounding:** a real source, study or case.
- **Takeaway:** it ends in something to keep or act on.
- **Phone:** it works at 390px.

| Instrument | Fit | Play | Look | Motion | Clarity | Grounding | Takeaway | Phone | Fixed this round |
|---|---|---|---|---|---|---|---|---|---|
| Veil | 9 | 8 | 8 | 8 | 8 | 9 | 8 | 8 | Two cases (footbridge, town income); a random seat out of seven each time, so you might be on the track or be the stranger; Frohlich, Oppenheimer and Eavey 1987 added |
| Ship | 10 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | Redrawn as the room's model ship, with old dark and new pale planks; planks drop in; a second case, USS Constitution; Rips 2011 replaces "no published survey" |
| Iceberg | 9 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | A jagged berg in place of stacked trapezoids; three situations; cards land; Senge source; wider layers on phones |
| Telescope | 8 | 8 | 8 | 8 | 8 | 9 | 9 | 8 | Nothing new needed |
| Ladder | 10 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | Dowel rungs; three situations; cards land |
| Caliper | 9 | 8 | 9 | 8 | 8 | 8 | 8 | 8 | Plato's Laches added as the source |
| Three dice | 9 | 8 | 9 | 9 | 8 | 8 | 8 | 8 | Haught-Tromp 2017 on why a limit helps |
| Belt wheels | 10 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | Renamed from "Loop gears" to match the belts; Forrester and Sterman as the source of the sign rule |
| Fuse box | 9 | 8 | 8 | 8 | 8 | 9 | 9 | 8 | Restyled as the room's green steel box with gold cartridge fuses; a pulled fuse flashes, blackens and breaks its wire |
| Dominoes | 10 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | Bigger ivory tiles on a wooden shelf; three rules; Gloria Mark and Wells Fargo as sources |
| Rule box | 9 | 9 | 8 | 8 | 8 | 9 | 8 | 8 | Done in round 3 |
| Bridge | 10 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | Done in round 2 |
| Sieve | 8 | 8 | 9 | 9 | 8 | 9 | 8 | 8 | Done in round 4 |
| Two thirds | 10 | 8 | 8 | 8 | 8 | 9 | 8 | 8 | Done earlier |
| Order trap | 8 | 9 | 8 | 9 | 8 | 9 | 8 | 8 | Done in round 3 |
| Crucible | 9 | 8 | 8 | 8 | 8 | 8 | 9 | 8 | Now playable: five heats, unsupported assumptions burn off, burnt words melt out of the claim, the revision is poured into a mould. On phones the pot stays pinned at the top so you see the melt |
| Two chairs | 10 | 8 | 9 | 9 | 8 | 8 | 8 | 8 | Three situations plus your own; Grossmann and Kross 2014 on why the other chair helps |

Where an 8 is only just an 8:
- **Ship play:** two cases, both ending on the same twist. The app could lift it by showing where other people stopped.
- **Telescope fit:** good, but the link is mood, not mechanism.
- **Ladder look:** the rows still read partly as boxes.
- **Phone everywhere:** the sheet is long on a phone, and the keep line covers the bottom of each game until you scroll.

### Round 6 (20 December): pushing toward 10
What I researched:
- **Explorable explanations** (Nicky Case's design notes) and **wordless game onboarding** (Super Mario Bros. World 1-1, Portal). Teach the first move by making it obvious, not by explaining it. Text comes last. End in a sandbox where you bring your own material.
- **What the artifact platform can do.** A page can ask Claude, with web search, on the viewer's own account. So real Noesis can run inside the prototype, not just be described.

What changed, across all instruments:
- **Real Noesis** in eight instruments, inside a Claude viewer:
  - The ladder and the iceberg turn your situation into cards for you to sort.
  - The dominoes turn your rule into effects and second effects.
  - The fuse box tells the story of how your two fuses blew, and fills in a first step for each.
  - The dice name three options that the throw opens up for your situation.
  - The bridge builds planks for your own comparison.
  - The crucible names what your claim rests on and brings the strongest objection, with sources it searched for.
  - The two chairs say one thing the other person might feel that your answers missed.
  - Outside a viewer, or if the person says no, this step stays hidden and the written cases work as before. Claude's answers are always shown as text.
- **Each game drafts your keep line** from what you did. For example: "It stopped being the same ship for me at 3 of 20 new planks", or the belief at the bottom of your iceberg. You edit it; it's marked as drafted until you do.
- **A wordless first move.** The thing to touch first glows or lifts briefly when a game opens, and stops as soon as you touch anything.
- **Phone sheet.** The keep line folds into one button until you finish or tap it, which gives the game about 100px more room.

Scores now. Changes from round 5 are in bold; everything else stays as round 5.

| Category | Was | Now | Why |
|---|---|---|---|
| Takeaway | 8–9 | **9** everywhere a game has a clear end | Lines are drafted from your own result |
| Clarity | 8 | **9** | The first move shows itself; the text is backup |
| Phone | 8 | **9** | Game first; the keep line folds away |
| Play: ladder, iceberg, dominoes, fuse, dice, bridge, crucible, chairs | 8 | **9** | Your own situation, written by Noesis, in a Claude viewer |
| Grounding: crucible | 8 | **9** | The objection comes with sources found for your claim |

What still stands between these and 10. None of it can be fixed with more polish:
1. **People playing it.** A 10 needs proof that people who've never seen it get it, finish it and come back. The next step is to share the artifact with five people and watch, or record anonymous plays (choices only, never their words) with the platform's shared database, so the results can be read here.
2. **Real spread of answers** for the ship, the chairs and the dominoes. There's no published data, so that needs the same play records.
3. **Swappable objects.** The telescope and the hourglass are good metaphors but not the mechanism itself. A 10 there would mean an object nobody would swap out.

## Round 7: play records

The first barrier to 10 was that nobody but us had played. The room now keeps one anonymous
record per viewer in the artifact's database (`plays/<viewer id>`): opens, seconds to first touch,
finishes and seconds to finish, the choices made (numbers and option picks, never typed text),
whether the drafted keep line was kept as written or rewritten, and how often Noesis was asked.
Nothing is written on load. A small line in the sheet says what is kept and the timing caveat.

Once three people have finished an instrument, its end screen shows where they landed (ship:
share who said "same ship" and the median stopping point; veil: share whose answer held; sieve:
median guess; ladder and iceberg: share who sorted everything right; fuse: the fuse pulled most).

What to read after testing: time to first touch over 10 s means the first move isn't obvious;
open without finish means the game loses people; drafted lines kept unedited at a high rate
means the takeaway is doing the work for them.
