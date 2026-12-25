# Audit coverage plan

Fixed on 2026-12-25 for commit `e23d9cf`, before any audit test was run. The
typecheck, lint, unit-test and build baseline had already been recorded.
Changes after this point go in the change log below with a reason. Failed or
blocked tests stay in the denominator.

The list of tests is [coverage-matrix.csv](coverage-matrix.csv): 78 mandatory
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

All on 2026-12-25. No test was removed and no pass criterion was changed.

1. **Count corrected.** The plan said 80 mandatory tests; the matrix held 78.
2. **Target moved to `cb65d1f`.** PR 159 merged during the audit. The build,
   automated tests, screen sweep, data, deletion and performance checks were
   run on the new version. Authentication, sharing and AI limit results from
   `e23d9cf` were kept because the files they cover did not change.
3. **Signed-in tests used the development build.** The app connects to local
   emulators only in development. Signed-in behaviour on the production build
   is therefore not verified.
4. **Two tests added** after an unexpected result: TC-DATA-16 and TC-DATA-17.
   The mandatory total is now 80.
5. **WP1 and WP2 retested on `5df1827`.** Eleven rows were updated. TC-PLAY-06
   moved from fail to blocked, because it now needs a phone. Results for areas
   the repairs did not touch still refer to `cb65d1f`.
6. **TC-PLAY-04 and TC-OPS-04 moved from fail to blocked.** The support email is
   added, but these tests check the live site, which does not have it yet.
