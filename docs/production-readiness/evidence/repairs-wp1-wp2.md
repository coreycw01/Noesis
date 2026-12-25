# WP1 and WP2 repair receipts

Code version `5df1827`, 2026-12-25. Maker and tester were the same reviewer, so
every repair still needs an independent audit decision.

| Repair | Finding | What changed | Regression test | Retest | Audit decision |
| --- | --- | --- | --- | --- | --- |
| R-01 | F-01 | Signing out or changing account removes the workspace copy from the device. Unsent changes ask first. | device-records, firebase-rules | RT-01: TC-AUTH-07 pass | Pending |
| R-02 | F-02 | Parts loaded on demand have their own placeholder. The Desk thought box had the same fault and is fixed too. | unsaved-text-safety | RT-02: TC-DATA-16 pass | Pending |
| R-03 | F-03 | Sign-in uses the session store chosen at start-up. | unsaved-text-safety | RT-03: TC-DATA-17 pass | Pending |
| R-04 | F-04 | The Android app holds its own retry page. The web start-up message has a button. | store-readiness | RT-04: TC-ERR-03, TC-AND-05 pass; phone check blocked | Pending |
| R-05 | F-05 | AI replies and public pages can be reported. | content-report, account-data | RT-05: TC-AI-05, TC-PLAY-07 pass | Pending |
| R-06 | F-06 | Privacy and deletion pages rewritten, with a support email. The public name is still missing. | support-contact | TC-PLAY-02 still fails; TC-PLAY-04 and TC-OPS-04 wait for deployment | Open |
| R-10 | F-10 | Account deletion removes usage counters and sent reports. | account-data | RT-10: TC-DEL-02 pass | Pending |
| R-13 | F-13 | Plain error messages, shown inside the sign-in form. | store-readiness | RT-13: TC-AUTH-12 pass | Pending |
| R-14 | F-14 | Page-not-found screen, including unknown demo addresses. | store-readiness | RT-14: TC-ERR-01 pass | Pending |
| R-19 | F-19 | Deleted text is removed after 30 days. Switched on after Corey approved D4 on 2026-12-25. | account-data | Works on test data; not yet run on live data | Pending |
| R-21 | F-21 | The demo shows a placeholder address. | store-readiness | Mailbox not found in the demo | Pending |
| R-22 | F-22 | Unreadable links return their own message and a 400 or 422 status. | public-link-errors | Three blocked links checked | Pending |

## Checks on this version

| Check | Result |
| --- | --- |
| Logic tests | 655 of 655 |
| Security tests | 16 of 16 |
| Database rules and account data | 50 of 50 |
| Type check, lint, production build, dependency audit | Pass; 25 existing lint warnings |
| 16 demo pages on the production build | All open, no page errors |
| Android debug build with the retry page | Builds |
| Start-up size budget | **Fails**: 897 KB against 400 KB, up from 889 KB. Public profile 533 KB against 450 KB, up from 522 KB (F-18) |

## Faults found during the retests

- With two tabs open, the second tab could write the device copy back after
  sign-out. Fixed, with a test.
- The report control closed the Desk thought box and lost the thought. Fixed,
  with a test.
- The button on the account deletion page had an invisible label. Fixed.
- The database suite must start from an empty emulator. A second run on the
  same data fails, and passes again after clearing it.

## Not verified

- Signed-in behaviour on the live site, and anything on a phone.
- Reports on a real AI reply. The test used a stand-in reply.
- Nobody is alerted when a report arrives. Check `contentReports` in the
  Firebase console.
