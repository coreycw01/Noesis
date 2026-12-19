# Noesis instruments: audit and redesign

Handoff for the chat that owns the "Noesis thinking instruments" prototype (the 16-instrument HTML page dated Dec 17, 2026) and the app instruments in `src/components`. Written Dec 19, 2026.

This document covers four things: what to keep, cut, merge or rebuild; the new instruments that replace merged ones; the design test every instrument must pass; and which research claims still need checking.

---

## 1. Principles

1. **Measure the act of thinking, not the content.** Husserl split thinking into *noesis*, the act, and *noema*, what's thought. The README calls Noesis a tool for "noticing how you make sense of it". Every instrument must measure **how** the person thought: how they tested, how far they updated, whether their answers hold together, what changed sides. Not only **what** they concluded.
2. **No one-and-done instruments.** Each instrument needs at least one of:
   - a content bank that refreshes,
   - a crowd that changes,
   - a run on the user's own records,
   - a trigger that reopens it when a record changes or an outcome resolves.
3. **Unique jobs.** Two instruments may not measure the same thing. Each metaphor (sounding line, test bench, calibration) belongs to one instrument only.
4. **Plain object names, ideas as subtitles.** Keep names like Caliper, Coin and Jars. Put the philosophical or psychological idea in the "Trains" line and the Knowledge card, e.g. "The Coin. Trains: reflective equilibrium (Rawls)." No Greek names on tools.
5. **Outputs feed other instruments.** A finding in one instrument should become input to another, e.g. Caliper flips → Concept gaps, experiment verdicts → the Jars.
6. **One set of stage names.** The prototype uses Define, Enact, Integrate and Express. The approved cycle in `docs/NOESIS_PRODUCT_DIRECTION.md` is **Encounter → Question → Claim → Praxis → Revise**. Pick one set before building.

---

## 2. The final lineup: 11 instruments

| # | Instrument | Trains (the idea) | Stage | Status |
|---|---|---|---|---|
| 1 | **Caliper** | Essence, necessary and sufficient conditions, vagueness | Question | Merged (absorbs 3 concept tools and the Ship's drift) |
| 2 | **Rule box** | Falsification, confirmation bias (Popper, Wason) | Question | Keep |
| 3 | **Two thirds** | Modelling other minds (level-k reasoning) | Encounter | Keep, fix |
| 4 | **Order trap** | Reflective equilibrium, detail sensitivity | Claim | Keep, fix |
| 5 | **The Coin** | Reflective equilibrium, status-quo bias (reversal test) | Claim | **New** (replaces Ship, Machine, Veil) |
| 6 | **Sieve** | Bayesian updating, base rates | Claim / Revise | Keep, fix |
| 7 | **Loop gears** | Systems thinking | Praxis | Merged (absorbs Valves and Iceberg) |
| 8 | **Fuse box** | Prospective hindsight (pre-mortem) | Praxis | Keep, fix |
| 9 | **Analogy bridge** | Analogical reasoning | Question | Keep, fix |
| 10 | **How sure?** | Calibrated confidence | Revise | Build (ranked #5 in the prototype, not built) |
| 11 | **The Jars** | Metacognitive monitoring, intellectual humility | Revise | **New** (calibration readout) |

**Become features, not games:**
- **Three dice** → the "I'm stuck" help inside any instrument.
- **Ladder** → a marker on every ground and annotation (*saw / read into / concluded*).
- **Two chairs** → the second step of the Steelman card.

**Cut:** Valves and Iceberg as separate instruments (absorbed by Loop gears), Two chairs as a separate instrument, Ship, Machine and Veil as separate instruments (now scenarios in the Coin).

### Process test results

| Result | Instruments |
|---|---|
| **Pass** | Rule box, Caliper, Coin, Sieve, Jars |
| **Partly pass** | Two thirds, Order trap, Loop gears, Analogy bridge |
| **Fail until fixed** | Fuse box (records what you wrote, until it checks whether the fuse blew); Three dice (fails outright, hence becomes help) |

---

## 3. Merged and new instruments

### 3.1 The Caliper: one Concept boundary instrument
**Absorbs:** Boundary Map (`Concepts/ConceptBoundaryMap.tsx`), Boundary Bench (`ConceptBoundaryBench.tsx`), Concept Test Bench (`ConceptTestBench.tsx`, `lib/concept-test-bench.ts`), and the Ship's gradual-change idea.

**The object.** The jaws are the definition.
- **Cases between the jaws = Fits. Cases outside = Doesn't fit.** This replaces the Boundary Map.
- **A case resting on a jaw edge = "My definition doesn't say".** It's recorded as the missing clause the definition needs (`definitionGaps`). This replaces the Test Bench and keeps its best finding.
- **Closing the jaws** steps the definition down 40 → 20 → 10 → 5 → 3 words. Any case that changes sides as you cut gets a rust mark. This is the existing distill mechanic.
- **Drift** (from the Ship): take one case and change it one step at a time until it crosses a jaw. That shows exactly where the line is.

**Fixes to the prototype Caliper:**
1. **"Your own word" mode has no test cases** (`cases:[]`), so change-of-side detection never runs. Cases must come from the concept's own saved examples, edge cases and counterexamples.
2. **"Kept through every cut" matches exact words only.** "right" and "rightly" count as different words. Add simple stemming, or let the user mark which words they consider the same.
3. **Wire the handoff the prototype promises.** Versions and cases that changed sides go into the concept record as cases and gaps.
4. **Don't call it calibration** (the code uses `cal`). "Calibration" belongs to the Jars.

**How it keeps going:**
- Any edit to the definition re-measures every case.
- Edge cases sit there until a clause settles them.
- Evolution shows how the surviving core words drift over months.

### 3.2 Loop gears: absorbs Valves and Iceberg
- **Valves → "turn two teeth":** name a rule, then step the first wheel one and two gears out to see effects of effects.
- **Iceberg → the motor under the floor:** the bottom layer is the belief that drives the first wheel. A loop can't be finished without naming what powers it.
- **Predict first:** the user predicts "grows or settles?" before the reveal. Today they only watch.
- **Bank:** the prototype has only 3 loops. Build loops from the user's own records, e.g. a Practice's missed days and their notes. When a practice keeps failing, offer a loop.

### 3.3 The Coin (new): replaces Ship, Machine and Veil
**The object.**
1. Heads: commit to an answer.
2. Flip the coin: a twist changes where you stand.
3. Tails: answer again.
4. If both faces agree, the coin rings true. If they don't, it shows the seam and asks which answer you'll keep.

**Measures:** whether your answer depends on where you happen to stand (your current situation, your position, your own interest).

**Grounding:**
- Bostrom & Ord's *reversal test* (2006, *Ethics*): a check for status-quo bias.
- De Brigard's experience-machine flip (2010).
- The two-step veil method from Huang, Greene & Bazerman (PNAS 2019).

**Bank at launch (about 20 scenarios), then a few new ones a month:**
- the Machine (plug in, then you're already plugged in)
- the Ship (where you stop, then the old planks come back)
- the Veil, **moved off the trolley cases** to a case about sharing out a scarce resource, so it no longer overlaps the Order trap
- reversal-test pairs
- other status-quo flips

Crowd reveals only after 30 answers (see section 6).

**Not the Order trap:** the Order trap tests whether one detail in the case moves you. The Coin tests whether your own standpoint moves you.

### 3.4 The Jars (new): real calibration
**Combines:** How sure?, Sieve estimates, experiment predictions, Fuse box outcomes, and Belief update. The existing `CalibrationBar` is renamed **Grounds balance**.

**The object.**
- Five jars, one per confidence band (50–60% up to 90–100%).
- Each prediction made with a stated confidence waits until it resolves, then drops into its jar as a hit or a miss.
- A line marks where each jar should fill (the 70% jar should hold about 70% hits). Distance from the line is calibration.

**What feeds it:**
- How sure? estimates (resolve immediately)
- Sieve guesses
- experiment predictions, once the result is in (needs a new closing verdict; see 4.2)
- "Will this fuse blow?" when a commitment ends
- Position confidence when a position is abandoned or confirmed
- Two thirds crowd guesses (see 4.1)

**When to show it:**
- No curve until about 20 predictions have resolved. That's a judgment call, the same idea as the 30-answer floor for crowd numbers.
- Use a Brier score as the overall number (standard in Tetlock's forecasting work).

### 3.5 The Ladder becomes a marker on grounds
- Every ground in a Position and every annotation gets a marker: **saw / read into / concluded**.
- The Arch draws grounds the user only read into as thinner stones.
- It runs on the user's own records, so it never runs out.

### 3.6 Two chairs joins the Steelman card
- "Answer as the other person would" becomes the Steelman card's second step.
- It ends with the check: "Would the other side sign this?"

---

## 4. Fixes to the kept prototype instruments

### 4.1 Two thirds (moved to partly pass)
- **Knowing the theory alone doesn't spoil it.** The textbook answer is 0, but picking 0 loses, because real crowds pick around 33 and 22 (Nagel 1995).
- **What does weaken it:**
  - A pick of 0 can't be told apart from a remembered textbook answer.
  - Nagel found repeated play by the same group slides toward 0. A weekly round among the same Noesis players becomes a learnable pattern, so "effectively without end" is wrong.
- **Fixes:**
  - **Score the crowd guess, not the pick:** how far off was your read of the average? The crowd keeps changing, so this stays a real test.
  - **Rotate the fraction every week** (half, two thirds, three quarters, four thirds). Four thirds pushes the answer up toward 100, which breaks the "always go low" habit.
  - **Rotate the setting** (plain numbers, when to sell, when to arrive).
  - **Show crowd-reading error over the weeks**, not step count, and feed it to the Jars.

### 4.2 Other kept instruments

**Rule box (Wason 2-4-6)**
- Klayman & Ha (1987): testing only cases you expect to fit is a mistake only when the hidden rule is **broader** than the guess.
- Check every Level 2 and Level 3 rule against this, or the instrument sometimes teaches the wrong lesson.
- Add a bridge to Positions: "What test would break this?"

**Order trap**
- One person sees one order per pair, so it can't show that order moved *them*; that's a crowd-level effect.
- Reword "Trains" to what it can show: your own split, and whether your stated reason survives the challenge case.
- The bank has 10 of the claimed 40 pairs.

**Sieve**
- The maths is right: 10 faulty laptops in 1,000, 9 caught, 99 false alarms, about 8% of flagged laptops are faulty.
- It's one fixed scenario. Randomise the base rate, test accuracy and setting.
- Link to Positions: "How far should this one new piece of evidence move you?"

**Fuse box**
- Move it into Praxis and Goals. The two pulled fuses become checks on a commitment.
- When the run ends, ask "Did the fuse you pulled actually blow?" and send the answer to the Jars. That's what makes it pass the process test.

**Analogy bridge**
- The newer version (planks that hold, flex or give, with a cited source) is good, but it has only 2 pairs.
- Grow the bank, and offer it whenever a Position's grounds contain "like" or "just as".

**Three dice**
- Its labels disagree: the drawing says twelve-sided dice, the bank says 24 faces per die. Fix when converting it to help.

**Across all of them**
- Nothing is saved except the rule library (`noesis-games-lib` in the browser's localStorage).
- "Your week" answers go into the drawer and never come back. Every instrument needs a trigger to resurface.

---

## 5. Existing app instruments (`src/components`)

| Instrument | File | Verdict | Action |
|---|---|---|---|
| Position Arch | `Vault/PositionArch.tsx` | **Keep, signature instrument** | Link each ground to the assumptions it needs, so a pulled stone actually drops grounds and shows what support is left. Allow saving a pull as a new Inquiry ("What if X is false?"). In Plato's divided line, *dianoia* reasons from assumptions and *noesis* tests them to see what holds without them; pulling stones is literally that move. |
| Evidence scale | `Questions/InquiryScale.tsx` | Keep | Ask what makes an item "strong" (where it came from, how direct, whether it was repeated). |
| Source sounding line | `Library/SourceSounding.tsx` | Keep, fix | Let depth fade back, and re-sink it when a new annotation, citation or linked Position points at the source. |
| Practice Path | `Practices/PraxisReadings.tsx` | Keep | Weekly question: "What made the missed days miss?" |
| Say / Do gauge | `Practices/CommitmentGauge.tsx` | Keep | Goals only. |
| CalibrationBar | `Vault/CalibrationBar.tsx` | **Rename to "Grounds balance"** | It counts support against challenges and ignores strength, so it isn't calibration. Real calibration moves to the Jars. |
| PositionCalibrationGauge | `Vault/PositionCalibration.tsx` | **Delete** | Not mounted anywhere. It says "lower confidence", contradicting the CalibrationBar. Also reword `positionReviewCue` in `lib/position-grounds.ts` ("Review confidence: N points above evidence balance"), which repeats the contradiction. |
| Inquiry Lean | `Questions/InquiryLean.tsx` | Fix | It's named "lean" but never shows a direction. Use `answerWeight` to tilt toward the leading answer, show "contested" when answers are close, and drop the arbitrary cap of 4. |
| Inquiry sounding line | `Questions/InquirySounding.tsx` | **Replace** | A 4-item checklist that reuses the Source metaphor. Replace with a reading over time: days open since the evidence last changed, and whether the saved answer still matches what the Scale now favours. |
| Experiment Test Bench | `Practices/PraxisReadings.tsx` | Rename and finish | Its name collides with the Concept Test Bench. Add a closing verdict (supported / contradicted / mixed) plus the confidence stated beforehand, and feed it to the Jars. |
| Positions under heat | `Home/TodayInstruments.tsx` | Re-sort | Sort by challenges added since confidence was last reviewed, not by raw count. |
| Boundary Map, Boundary Bench, Concept Test Bench | `Concepts/*` | Merge | Into the Caliper (3.1). |
| Belief River and confidence history | `Evolution/BeliefRivers.tsx`, Position page | **Not checked** | Possibly two views of the same confidence series. Check. |

---

## 6. Gaps the core ideas expose

- **Akrasia (knowing better but doing otherwise).** The biggest gap for an app built around Praxis: no instrument covers the gap between belief and action. Fix Mirror so it flags a high-confidence Position whose linked practice keeps getting missed, and asks about it. Decide whether that becomes a 12th instrument or a repaired Mirror.
- **Aporia (productive puzzlement).** Every instrument pushes toward an answer. When the Coin or the Caliper leaves something unresolved, let the user save it as an open Inquiry on purpose, not as a failure.
- **Monitoring vs control** (Nelson & Narens). The set leans toward monitoring. Only the Rule box (choosing the next test) and the Fuse box (what you'll do this week) train control. Keep both strong.

---

## 7. Crowd data rules (from the prototype's research, kept)

- **When to show numbers:**
  - fewer than 30 answers: "results unlock at 30"
  - 30–99: bands ("about 7 in 10")
  - 100+: whole percentages with the count
  - always "of Noesis players who answered"
- **Never blend** published data with Noesis player data; label both.
- **Avoid steering answers:**
  - reveal only after the user commits
  - count only the first answer
  - shuffle option order
  - offer a real "neither" where one exists
  - compare only with people who saw the same order
- **Treat beliefs as sensitive data:**
  - users write their answer but can't read it back
  - totals are readable only past 30
  - randomise on the phone for belief questions
  - get privacy (GDPR) review
- **Licensing:** the PhilPapers 2020 data is licensed CC BY-NC (no commercial use). Bundling it in a paid app needs permission.

---

## 8. Research claims: verification status

| Claim | Status |
|---|---|
| De Brigard 2010: about half of 72 students chose to stay plugged in | **Holds**: 54% chose to return to reality |
| Huang, Greene & Bazerman 2019 veil study exists; veil reasoning raised utilitarian footbridge answers | **Holds**. The specific "21% → 37%" figure is **unconfirmed**; check the PMC full text (PMC6883824) |
| Politiken 2005: 19,196 players, average about 33, winner about 22 | **Unconfirmed**; a search found nothing. Check before using in a reveal |
| NYT: 78% never heard a "no" in the 2-4-6 task | **Unconfirmed** (the prototype itself cites it second-hand via Hacker News) |
| Klayman & Ha 1987; Mitchell, Russo & Pennington 1989; Bostrom & Ord 2006; Nagel 1995 | From memory, not re-checked this session |

---

## 9. Suggested build order

1. **Quick fixes in the app:**
   - delete `PositionCalibrationGauge`
   - rename CalibrationBar to Grounds balance and reword `positionReviewCue`
   - rename the Experiment Test Bench
2. **How sure? and the Jars.** Several instruments depend on their outcome data.
3. **The Caliper merge** (replaces three Concept tools).
4. **The Arch:** link grounds to assumptions.
5. **The Coin**, with the first 20 scenarios.
6. **Loop gears merge, Ladder marker, Steelman second step.**
7. **Bank growth:** Order trap to 40, Analogy bridge, Sieve variants, Rule box breadth check.
