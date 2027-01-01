# MindfulStep AI browser extension

The Chrome Manifest V3 extension measures time on the active website in a focused normal Chrome window. It starts with monitoring disabled. The popup shows the current category and local totals. Educational and Productive time count toward the productive total. Social Media and Entertainment time count toward the recreational total.

## Load the extension in Chrome

1. Start the MindfulStep React and Spring Boot applications with MySQL. Flyway applies V11 for extension pairing and V12 for measured browser activity and consent windows.
2. In `browser-extension`, run `npm ci`, then `npm run build`. The unpacked extension is in `browser-extension/dist`.
3. Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select `browser-extension/dist`. Pin **MindfulStep AI** if you want it visible on the Chrome toolbar.
4. Open the popup and choose **Privacy settings**, then **Connect account**. Sign into MindfulStep on the opened page if needed. Select **Approve browser connection**, copy the one-time code, and paste it into the extension settings.
5. Select **Enable monitoring** in the settings and grant the optional tab permission. Use **Pause tracking**, **Resume tracking**, exclusions, or category overrides on this device. Use **Disconnect account** to clear local activity. You can revoke all connections from the dashboard's privacy page.

The defaults are `http://localhost:5173` for React and `http://localhost:8080/api/v1` for Spring Boot. To use other origins, set `MINDFULSTEP_WEB_URL` and `MINDFULSTEP_API_BASE_URL` before building. HTTPS is required for non-loopback origins. Use the same React origin in Spring Boot's CORS configuration. Reload the unpacked extension after rebuilding. Chrome 120 or later is required. See [Chrome extension alarms](https://developer.chrome.com/docs/extensions/reference/api/alarms) and [service-worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle/).

## Data and privacy

The optional `tabs` permission lets the service worker read the active tab's URL after consent. The worker extracts the hostname and discards everything else. There are no content scripts or broad browsing host permissions. Activity events contain only a domain, category, start and end timestamps, elapsed milliseconds, and a random event ID. Browser and extension pages, IP addresses, private hostnames, and incognito windows are outside tracking. An exclusion applies to its exact domain and subdomains and removes matching buffered events.

Activity is checkpointed on tab, window and idle changes and by a 30-second alarm. Chrome's 60-second idle threshold defines whether the user is active. Gaps longer than 45 seconds and time across browser restarts are conservatively excluded. Chrome service-worker suspension retains existing checkpoints within the same browser session. Local storage is limited to trusted extension contexts. The offline queue keeps up to 12,000 intervals and prunes intervals older than seven days when the extension runs. Turning off monitoring clears local activity and removes the optional tab permission. Pausing keeps existing activity and stops collection.

Pairing requires a signed-in MindfulStep web session, CSRF protection, an explicit approval, and a short-lived verifier-bound code. The browser extension stores a scoped credential for up to 30 days. The server hashes it and checks the current account version. Password resets invalidate prior credentials. Dashboard revocation is available if local disconnection takes place offline.

## Verification and Step 11

Run `npm test` to build the extension and check permission scope, domain extraction, exclusions, category overrides, active duration, idle and focus handling, worker recovery, buffering, and retry receipts.

With Step 11, the extension sends domain-only batches to `POST /api/v1/activity/sync`, syncs consent, pause and exclusions to Spring Boot, and retries unacknowledged events. Signed-in analytics use the measured browser reports; phone estimates remain separate. Keep reminders on a separate alarm and service-worker handler if timetable reminders are added later.

See the [pairing and synchronization contract](../docs/api/browser-extension.md).
