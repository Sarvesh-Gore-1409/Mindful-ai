## 7.3 Test Cases

**Table 8: Test cases**

| ID | Test case | Expected result | Result |
| --- | --- | --- | --- |
| TC-01 | Register with valid details | Create an account and open a signed-in session. | Passed |
| TC-02 | Sign in with valid credentials | Establish a server session and display the dashboard. | Passed |
| TC-03 | Sign in with an incorrect password | Return HTTP 401 Unauthorized. | Passed |
| TC-04 | Request a protected API without a session | Reject the request with HTTP 401. | Passed |
| TC-05 | Monitor browsing with consent | Record the active domain and browsing duration. | Passed |
| TC-06 | Monitor browsing without consent | Collect no activity and reject unauthorized uploads. | Passed |
| TC-07 | Classify website activity | Assign a site category and apply the user’s overrides. | Passed |
| TC-08 | Analyze insufficient activity data | Show insufficient data and withhold unsupported scores. | Passed |
| TC-09 | Calculate the weighted Focus Score | Use measured inputs only. The test fixture scores 73/100. | Passed |
| TC-10 | Exceed an approved browsing limit | Show a detox reminder when notifications are enabled and the cooldown has elapsed. | Passed |
| TC-11 | Meet a daily detox target | Count a measured day at or below the limit in weekly progress. | Passed |
| TC-12 | Exceed a limit after the plan ends | Automatically reactivate a completed recurring goal. | Unsupported |
| TC-13 | Complete the daily challenge | Award eligible XP and rewards once for a verified result. | Partial |
| TC-14 | Start, pause, resume and finish focus | Exclude paused time and record one completed session. | Passed |
| TC-15 | Send a question to Mochi in live mode | Return a relevant, structured Gemini response. | Passed |
| TC-16 | Request personalized career guidance | Display suitable career options and a learning roadmap. | Passed |
| TC-17 | Search Golden Study resources | Return relevant YouTube videos that leave time for practice. | Passed |
| TC-18 | Withdraw AI data-sharing consent | Exclude optional profile, conversation history and progress data from later AI requests. | Passed |
| TC-19 | Generate a weekly activity report | Show seven days of progress and separate browser usage from manual phone time. | Passed |
| TC-20 | Open the admin dashboard as a normal user | Deny the admin overview request with HTTP 403. | Passed |
| TC-21 | Submit invalid registration data | Return HTTP 400 Bad Request. | Passed |
| TC-22 | Store and retrieve activity in MySQL | Restore the correct account’s records without counting duplicate events twice. | Passed |
| TC-23 | Simulate an unavailable Gemini service | Show an error and keep guided replies available. | Passed |
| TC-24 | Request a password reset by email | Deliver a valid single-use link to an external test inbox. | Blocked |
| TC-25 | Check all dashboard pages in a browser | Render every page without browser console errors. | Partial |

**Results** — 21 passed, 2 partial, 1 blocked and 1 unsupported, using the implementation-specific criteria above.

### Scope and open items

- TC-02 and TC-04 use Spring Security sessions. The application does not issue JWTs for dashboard sign-in. TC-07 uses six site categories. TC-11 counts measured days within target.
- TC-12 — The three-week plan ends after 21 days. A new plan requires approval. Automatic reactivation is unsupported.
- TC-13 — Server-side XP and duplicate prevention passed. The daily challenge selection and completion flow still needs a full run.
- TC-24 — Local mail capture and reset checks passed. External Gmail delivery and redemption require a configured test inbox and Google App Password.
- TC-25 — Chrome checks covered all four experience categories. A console check for every dashboard page remains outstanding.

### Verification evidence

The table maps the [recorded integration and browser checks](../development-progress.md), [live Gemini verification](../api/mochi-gemini.md#verification) and [YouTube verification](../api/educational-resources.md#deployment-verification) to 25 scenarios. The 230 automated tests are supporting evidence, not 230 additional scenarios.

Two additional calculation checks used synthetic data. For TC-11, two of three completed, measured days were within a 10-minute limit. The check excluded an unmeasured day and the current day. For TC-14, a 60-second timer completed after 20 active seconds, a 90-second pause and 40 more active seconds.
