# Noesis production readiness

**Status on 2026-12-25: not ready for release. WP1 and WP2 are repaired and wait for deployment, phone checks and independent review.**

The audit covered `cb65d1f`, the live site. The repairs are in `5df1827` on the
working branch and are not live.

| Measure | Now | Needed |
| --- | --- | --- |
| Mandatory tests run | 65 of 80 (13 blocked, 2 unfinished) | 80 of 80 |
| Mandatory tests passed | 54 of 80 | 80 of 80, or an exception Corey signs |
| Sampled groups run | 10 of 11 | 11 of 11 |
| Sampled groups passed | 4 of 11 | 11 of 11 |
| Open release blockers | 6 | 0 |
| Repairs retested by their maker | 11 of 23 | Every blocker |
| Independent review | AI review of WP1 and WP2 done; human review not done | Done for every blocker |

Files: [coverage plan](coverage-plan.md), [coverage matrix](coverage-matrix.csv),
[findings and backlog](findings.csv), [evidence](evidence/results.md),
[WP1 and WP2 repair receipts](evidence/repairs-wp1-wp2.md),
[separate review](evidence/separate-review-wp1-wp2.md).

## Scorecard

These are the audit scores. They will be set again by an independent review.

Scores are provisional judgements by the same reviewer who ran the tests. No
category passes, because each one has a failed or unfinished mandatory check.

| Area | Score | Why |
| --- | --- | --- |
| Interface and identity | 7 | Distinctive and consistent; visible defects and accessibility failures |
| User experience | 6 | Saving and recovery are strong; Reflection text can be lost |
| Technical architecture | 7 | Large test suite and clean type check; the start-up bundle keeps growing |
| Performance and reliability | 4 | Slow first load; second tab fails; nothing tested on a phone |
| Security and privacy | 6 | Access control is solid; data remains after sign-out; weak privacy contact |
| Product completeness | 7 | All nine record types work; no reporting; offline screen missing |
| Google Play readiness | 2 | Correct target version; nearly all submission material missing |
| Operations after launch | 2 | No crash reports, staging or tested backup |

## Roadmap

| Package | Contains | Outcome |
| --- | --- | --- |
| WP1 Protect people's data | F-01, F-02, F-03, F-10, F-19 | No lost text and nothing left behind |
| WP2 Meet Play's core rules | F-04, F-05, F-06, F-13, F-14, F-21, F-22 | Offline screen, reporting, private contact, plain messages |
| WP3 Be able to operate it | F-08, F-09, F-11, F-12, F-15 | Crash reports, staging, backups, stronger CI |
| WP4 Speed and polish | F-16, F-17, F-18, F-23 | Faster start and accessible controls |
| WP5 Submit | F-07, phone tests, signing | A signed build in closed testing |

Do them in this order. Each repair gets a regression test, a rerun of its failed
test, and a check of nearby features. The Atlas layout and the product's names
and learning loop stay as they are.

## Release gates

- [ ] All mandatory tests pass, or Corey has signed a named exception
- [ ] No open P0 or release blocker
- [ ] Every area scores at least 9, with its mandatory checks complete
- [ ] Every blocker repair reviewed by someone other than its maker
- [ ] Phone tests complete: offline start, resume, Back, keyboard, recording, Google sign-in
- [ ] Signed release bundle built from the exact commit tested
- [ ] Data safety, rating, listing, privacy page and reviewer access complete
- [ ] Restore from backup rehearsed
- [ ] Closed testing completed, if the account type requires it
- [ ] Corey authorizes publication

## Decisions needed

| | Question | Recommendation |
| --- | --- | --- |
| D1 | Approve WP1 and WP2? | Approved 2026-12-25 |
| D2 | What public name and support email should Noesis use? | Both supplied 2026-12-25 |
| D3 | Create a separate staging project, and allow crash reporting? | Yes to both; backups may add a small cost to agree first |
| D4 | Remove deleted text from history after 30 days? | Approved 2026-12-25. Switched on in the deployment settings; starts when this branch goes live |
| D5 | Keep manual retry for offline saves? | Yes. It is honest and loses nothing |
| D6 | Stop giving new accounts three commitments? | Yes, offer them as suggestions |
| D7 | Is the Play account personal or an organization? | Created about mid-2026. If personal, plan for 12 testers over 14 days |
| D8 | What is the minimum age? | Decided 2026-12-25: aimed at 18 and over, with no age check at sign-up. The Gemini API terms also bar apps likely to be used by under-18s, so a confirmation at sign-up is still recommended |

## Limits of this audit

- No phone or Android emulator was available.
- Signed-in tests ran on the development build with local emulators. F-02 and
  F-03 still need confirming on production.
- Live AI output and Google sign-in were not tested.
- The review was not independent.
