# Audit evidence

Commit `cb65d1f`, 2026-12-25, Node 22, Chromium. Test accounts and records were
invented and lived only in local emulators. Raw logs were not kept in the repo.
One email address is masked in the screenshots.

## Automated baseline

| Check | Result |
| --- | --- |
| Type check, production build | Pass |
| Logic tests | 640 of 640 |
| Security tests | 16 of 16 |
| Database and storage rules | 46 of 46 |
| Lint | 0 errors, 25 warnings |
| Production advisories | No unapproved high or critical |
| Startup size budget | Fail on all 6 routes |
| CI on `main` and deployment | Success |
| Android | Debug app and unsigned 4.4 MB release bundle built from a clean copy; 1 of 1 unit test. Early attempts failed because the download server was rate-limiting |

## Screens

[Light, 390x844](screens-light.webp) and [dark, 360x740](screens-dark.webp): 26 screens
each. The login tile shows a setup page because the local build has no Firebase
settings; it is not what people see on the live site.

| Measure, 52 screen loads | Result |
| --- | --- |
| Failed loads, page errors, console errors, sideways overflow | 0 |
| Screens with a serious or critical accessibility violation | 25 of 26 in each theme |
| Controls under 24px | 42 of 1,916 |
| Controls under 48px | 1,680 of 1,916 |

## Cold start

My Desk demo, 4x CPU slowdown, 1.6 Mbps, 150 ms delay. Useful content at 7.20,
6.97 and 7.29 s. First paint at 0.84 to 0.88 s. About 813 KB transferred.

## Results that were corrected

- The first stale sign-in test passed for the wrong reason (an invalid token).
  It was rerun with a valid old token and a control.
- The first hostname test proved nothing because the test machine has no DNS.
  It was rerun with substituted DNS answers and a public control.
- The first script-injection test never displayed the planted page. It was
  rerun and the page was confirmed on screen.
- Several failures came from the test scripts, not the app, and were rerun.

## Google Play sources

Google's help pages could not be opened from the test machine. These were read
through search extracts on 2026-12-25 and need a direct check before submission.

- [Target API level](https://support.google.com/googleplay/android-developer/answer/11926878): 36 for new apps from 2026-08-31.
- [AI-generated content](https://support.google.com/googleplay/android-developer/answer/13985936): in-app reporting. Productivity uses may be exempt, so whether it binds Noesis is a judgement; plan for it.
- [User data](https://support.google.com/googleplay/android-developer/answer/10144311): developer information, a privacy contact, retention and deletion.
- [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111): an in-app path and a web link.
- [Testing for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465): 12 testers for 14 days in a row, for accounts created after 2023-11-13.
- [Website wrappers](https://android-developers.googleblog.com/2020/10/developer-tips-and-guides-common-policy.html): a 2020 post; the current policy text was not read.
