# Dellivery NDR Rescue

India AI Open · Forward Deployed Engineer · Build

A pilot to recover failed cash-on-delivery shipments through multilingual web chat. Relay is the operator inbox. It runs locally with a practice workspace and optional sandbox integration. [Open the live demo](https://relay-ndr-rescue.relaydesk-0e64f771.workers.dev). Practice needs no login.

## Two-minute review

1. Open the [practice desk](https://relay-ndr-rescue.relaydesk-0e64f771.workers.dev). No login is required. Open Aarav's customer chat, reject the proposal and request a valid day and slot. Confirm and inspect the timeline.
2. In **New scenario**, choose Cash unavailable and Pilot Direct. Ask to pay online. A person takes over the case for review. Repeat with boAt to see the confirmation flow and pending payment state. Neither test contacts a real customer.
3. Under **Insights**, try ₹12 total spend and one confirmed delivery on a fresh practice page. Two accepted actions give ₹6 per action and ₹12 per confirmed rescue. The ₹10 review threshold applies to the latter. These are example inputs. Production costs and delivery outcomes require external reconciliation.

## Run locally

Use Node.js 24. No dependency installation or credentials are needed for the offline tests.

```sh
node --test
```

To start the console, run `node --no-warnings tools/serve.mjs` from the repository root and open http://127.0.0.1:8787/. Keep the terminal open. No login or credentials are needed for practice.

1. Open **Active**, select Aarav Mehta and open **Customer chat**. Change the slot to morning, then confirm. Inspect the updated timeline and the rescue rate under **Insights**.
2. Start a **New scenario**, choose the address issue and try the fictional address “Flat 21, Lake Road, near City Park, pincode 411021”. Try an invalid pin before correcting it.
3. Select a waiting shipment, choose **Take over**, send an operator message, then reply in Customer chat. Automatic responses stay paused until **Resume agent**. STOP still suppresses further messages. **Start review** opens the handoff with the oldest last update on the current page.

Practice uses ten fictional cases per browser session, up to ten extra scenarios and simulated TMS responses. Do not enter real personal details. To enable the separate sandbox workspace, set OPS_TOKEN to a long random operator secret and TMS_API_KEY to a dedicated sandbox key in the server environment before startup. Open the workspace menu and enter only the operator secret. Import an open AWB or manually sync a small page of open NDRs. Confirmations here change the sandbox. Keep evaluator and operator tenants separate. Only public assets are served from the public folder.

To enable evaluator hooks locally, stop the server and run these commands in PowerShell from the repository root.

```powershell
$env:ENABLE_EVAL = "true"
node tools/serve.mjs
```

Visit http://127.0.0.1:8787/health to check availability. Ctrl+C stops the server. The local server creates an ignored encryption key and database under .local. Keep them together, outside version control. Set ENABLE_POLL=true only with dedicated operator credentials to enable the local minute poll.

## Cloudflare Workers and D1

Use Node 24 and run `npm ci`. Run `npm run cf:init` once to register a dedicated sandbox tenant and generate separate local and deployment keys. Back up .local/worker-secrets.json securely. Never commit or share it. Losing CASE_SECRET makes existing encrypted records unreadable.

1. Run `npm run cf:local` for the local Worker on port 8795. Run `npm run cf:check` for a deployment dry run.
2. Run `npx wrangler login` and verify the correct free account with `npx wrangler whoami`. On a fresh account run `npx wrangler d1 create relay-ndr --update-config=false`. Replace the example database_id with your own ID to the existing DB binding in wrangler.jsonc. Reuse that database on subsequent deployments.
3. Run `npm run cf:deploy` to apply remote migrations and upload the Worker, assets and secrets. This enables the public evaluator and minute schedule. Verify /health, practice chat, operator access and both evaluator routes on the returned URL before submission.
4. Practice requires no login. For the operator workspace use the OPS_TOKEN from the private deployment file. Never enter the TMS key into the browser.

## Conversation checks

Run the sample replay locally with Python 3 and Node.js 24. Replace the path with your copy of the organizer's ZIP.

```powershell
python tools/replay.py "path/to/dellivery_pack_v1.zip"
```

This replays the original turns, then checks the expected outcome, action count, confirmation, date and slot, address fields, invalid-pin rejection, prepaid mode and no-reply handoff as applicable. A simulated Tuesday clock avoids Sunday conflicts. The fake transport treats well-formed pins as serviceable. Separate tests exercise unsupported pincodes, corrections, quota, concurrency, restarts and suppression. Gold fields stay in the scorer. The supplied pack was used during development, so these results cannot estimate hidden-test accuracy.

## Optional live contract probe

```sh
node tools/probe.mjs
```

This uses the organizer's sandbox. On a fresh run it creates one tenant and a synthetic unreachable-customer NDR. It looks up that shipment by AWB, requests a morning reattempt, repeats the same operation with the same key and reads the timeline again. It never picks an existing shipment from the feed to modify. Further runs reuse local state. If the account creation response is lost, investigate before creating another tenant.

Keep the ignored `.local/` directory private. Its `probe-private.json` contains the sandbox credential in plaintext for this local probe only. The separate report contains response shapes, counts and checks. Never upload local state, the pilot pack or API keys. The deployed service must use server-side secret storage.

## Verified scope · 26 December 2026

- Live sandbox with a synthetic NDR. The feed returned a data array and a page cursor. The AWB query matched one record. The pincode response exposed valid and serviceable flags. Shipment history contained one entry before scheduling, two after and two after replay. This covers a repeated key. Response loss was simulated separately.
- Offline client tests cover pagination, local quota management, transient errors, unsafe writes, scheduling dates and a lost successful response.
- Offline development replay passed 300/300 outcome checks after corrections to English address parsing and Tamil intent detection. It does not measure translation quality or verify real deliveries.
- To exercise both evaluator routes with real sandbox writes, first run the probe, then run `node tools/check-eval.mjs`. It uses the same HTTP handler as the Worker and five new synthetic NDRs. A repeat invocation resumes from its local state. Cached results are not new tests. This does not test the hosted URL.
- The sandbox reused one phone number across synthetic shipments in the test tenant. A new shipment created after STOP was correctly suppressed. Do not clear opt-outs. Run `node tools/check-eval.mjs --isolated` for a separate test tenant with STOP last. Subsequent invocations reuse that tenant. All live checks stay under the ignored .local directory. The offline checker test uses a temporary directory and mock network.
- To inspect prepaid status read-only, run `node tools/inspect-prepaid.mjs` with the same optional `--isolated` flag. It omits shipment identifiers, free-text event details and payment URLs. A second timeline event alone does not establish a payment-mode change.
- On 22 December the isolated run passed all five checks against the real sandbox through the local request handler. Each test shipment had two timeline entries after the action. Prepaid was verified as link sent and payment pending. The other checks covered rescheduling, return, address change and STOP.
- Local practice review in Brave covered desktop and simulated 320 × 568, 390 × 844 and 768 × 820 viewports. Checks included search, filters, handoffs, two-way chat, Hindi slot correction, Hinglish refusal, pincode correction, Tamil payment pending, STOP, abuse, restricted offers, timeline and metrics. A confirmed return increased resolved cases without raising the rescue rate. These checks used fictional shipments and a simulated transport service.
- The deployed evaluator passed five sandbox checks covering reattempt, address, prepaid link, return and STOP. Scheduled ingestion and no-reply handoffs were observed in D1 and the operator API. Authenticated UI checks and sustained load testing remain open. Voice calls are out of scope on the current free budget.

See [discovery](docs/discovery.md) and [architecture](ARCHITECTURE.md).

## AI usage log

22 December 2026 - Codex configured Workers and D1, added cursor-based polling and a regression test for partial retries. All 37 tests passed. The local Worker served practice cases and handled a scheduled event. The emulator could not connect to the external TMS on this machine. Running the Node handler with Wrangler local D1 via `node tools/check-eval.mjs --d1-local` verified five fresh sandbox outcomes. The local modes share test state to avoid duplicate writes. Public HTTP evaluation remains outstanding.

22 December 2026 — ChatGPT/Codex inspected the supplied data, drafted discovery and the infrastructure proposal, and generated the transport client, contract probe and tests. The participant ran the live probe in PowerShell. The initial review compared the redacted report with the API brief and exercised simulated failures offline. The full application has yet to be validated.

22 December 2026 — ChatGPT/Codex implemented the local intent classifier, language templates, confirmation policy, encrypted case snapshots, quota handling, scheduler, evaluator endpoints and tests. The first replay passed 276/300. Inspecting failures exposed mixed-script characters and extra address prefixes. After fixes the replay passed 300/300. The runtime uses a small local nearest-neighbour classifier for ambiguous requests and deterministic controls for writes. No external LLM receives chat data.

22 December 2026 — The first five live sandbox checks verified scheduling, return, address and opt-out. The prepaid case went to an operator. A participant-run read-only check showed PREPAID_PENDING with PAYMENT_LINK_SENT while shipment status remained NDR. ChatGPT/Codex corrected the state handling and the test fixture. The regression suite checks Tamil confirmation, lost responses, conflicting evidence and duplicate replies. Pending payments stay outside resolved metrics.

22 December 2026 - ChatGPT/Codex implemented the operator and customer views, practice fixtures, sandbox access controls and integration tests. The isolated live report was checked separately from the practice fixtures. Initial checks covered HTTP responses and local rendering logic.

22 December 2026 - Codex exercised the local practice UI in Brave and reviewed screenshots. The fixes keep a confirmation visible when a shipment leaves the Active filter, fit chat controls on short screens, and scroll to the latest message after sizing the operator input. Background updates can now arrive while typing. A Hindi regression test checks that a declined morning slot produces no write and only the confirmed evening slot is applied. All 36 automated tests passed.

22 December 2026 - Codex added project instructions for UI review and rubric checks. They guide development only. The deployed agent has no dependency on these files.

22 December 2026 - Codex integrated the selected navy and orange interface, the generated courier illustration, the shipment review queue and the Activity view. Local browser checks with fictional data covered a rejected morning proposal followed by one verified evening reattempt, draft preservation during takeover and STOP. The local practice service simulated the transport responses. The activity feed and metrics cover the current page.

23 December 2026 - Codex investigated overdue reminders, batched the D1 reads and added an overlapping scheduler test. All 39 local tests passed. The deployed worker still has a backlog from the earlier four-action limit.

26 December 2026 — Codex added rejection and date parsing tests, brand routing and the cost calculator. A first change misclassified six Hindi abuse examples. Moving abuse handling ahead of time rejection restored 300/300 development cases. The local suite passed 46 tests. Browser checks covered the cash-only handoff and ₹10 threshold. No external model receives customer messages.
