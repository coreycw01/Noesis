# Audit coverage plan

Fixed on 2026-12-25 for commit `e23d9cf`, before any audit test was run. The
typecheck, lint, unit-test and build baseline had already been recorded.
Changes after this point go in the change log below with a reason. Failed or
blocked tests stay in the denominator.

The list of tests is [coverage-matrix.csv](coverage-matrix.csv): 80 mandatory
tests and 11 sampled groups. Every row carries its requirement, risk, method,
expected result, evidence and finding.

## How coverage was chosen

- **Critical:** authentication, authorization, stored data, deletion, AI
  writes, security, device permissions, crash recovery, the Android package and
  Google Play policy. Every listed test must run.
- **High:** error copy, abuse protection, operations. Every listed test must run.
- **Medium and low:** shared visual components, sizes and themes. Sampled.

## Sampling

| Group | Population | Sample | Why this sample | Left out |
| --- | --- | --- | --- | --- |
| Screens | 26 screens x 3 sizes x 2 themes = 156 | 60 | Every screen appears twice, on both the common and the smallest phone width, once per theme | Landscape, foldables, large tablets |
| Accessibility | 26 screens x 2 themes | 52 | Automated checks are cheap, so all are run | Manual TalkBack, which needs a device |
| Text scaling | 26 | 6 | One screen per layout type: desk, map, list, detail, studio, timeline | The other 20 |
| Cold start | 26 | 1 screen x 3 runs | Home is the launch screen | Other entry points; real phone hardware |

Expand a group to its whole population if a sampled screen fails because of a
shared component, or if the failure touches data, security or privacy.

## Change log

None.
