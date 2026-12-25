# Separate review of WP1 and WP2

Two AI reviewers who did not write the repairs read the pull request on
2026-12-25 and tried to break it. Both said it was not safe to merge. This is a
second look, not a human security or privacy review.

| ID | Problem found | Result |
| --- | --- | --- |
| V-01 | Signing out could delete a Work draft that never reached the account, without asking | Fixed. It asks first |
| V-02 | If the 30-day removal failed partway, some text stayed for good | Fixed. An unfinished item is started again on the next run |
| V-03 | A deleted annotation stayed in its source's history | Fixed. Restored annotations are protected |
| V-04 | The privacy and deletion pages promised more than the code does | Corrected. They now name what is kept |
| V-05 | A session that ended by itself cleared the device, including unsent work | Fixed. The copy stays until the same person returns or someone else signs in |
| V-06 | A browser that refuses to delete its copy locked people out | Fixed. They can continue |
| V-07 | A slow tab could clear the next person's workspace | Fixed |
| V-08 | Anonymous page reports could be flooded | Fixed. JSON only, page must be public, shared daily limit |
| V-09 | The Android retry page blamed the connection for every failure | Wording corrected |
| V-10 | A second AI suggestion could not be reported, and some saved AI text had no report control | Fixed |
| V-11 | Removing one annotation from a source with a long history could exceed a database limit and fail every time | Fixed. Long histories are changed a few entries at a time |
| V-12 | AI records about a removed source's annotations kept their text | Fixed |
| V-13 | "Continue anyway" could open a workspace that never loads | Fixed. The page reloads |

V-11 to V-13 came from a second pass over the fixes. That pass found no way for
the removal to take text from a live, restored or recently deleted item. The
fixes for V-11 to V-13 were tested but have not had a third review.

V-13 has no test. V-07 and V-06 have no browser test. V-07 has a logic test. The other fixes have
a regression test, a browser check or both, except V-04 and V-09, which are wording.

## Still open

- Saved AI questions and answers, and uploaded photos and files, stay after an
  item is deleted. The privacy page says so.
- Turning AI off is not enforced by the server.
- Confirm that database backups are on before the 30-day removal goes live.
- Confirm that old usage counters expire in the live database.
- Unknown demo addresses show the right screen but may return status 200.

## Checks after the fixes

662 logic tests, 16 security tests and 55 database rules and account-data tests
pass. Type check and production build pass. Lint has no errors. The sign-in,
two-tab, shared-device, account deletion and reporting checks pass in a browser.
Four sign-out checks timed out when about eight browser sessions ran at once,
and passed when run in smaller groups.
