# Dellivery NDR Rescue

India AI Open · Forward Deployed Engineer · Build

A pilot to recover failed cash-on-delivery shipments through multilingual web chat. The conversation engine, evaluator API and local persistence are ready for testing. The browser UI and hosted deployment are still in progress.

## Run locally

Use Node.js 24. No dependency installation or credentials are needed for the offline tests.

```sh
node --test
```

To serve the evaluator on your own computer, run these commands in PowerShell from the repository root.

```powershell
$env:ENABLE_EVAL = "true"
node tools/serve.mjs
```

Visit http://127.0.0.1:8787/health to check availability. Ctrl+C stops the server. Node may print an experimental SQLite warning. The local server creates an ignored encryption key and database under .local. Keep them together, outside version control. Cloud deployment requires a D1 binding named DB, the schema in migrations/0001_cases.sql, a separate random CASE_SECRET and a scheduled trigger. See .env.example. There is no demo login yet.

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

## Verified scope · 22 December 2026

- Live sandbox with a synthetic NDR. The feed returned a data array and a page cursor. The AWB query matched one record. The pincode response exposed valid and serviceable flags. Shipment history contained one entry before scheduling, two after and two after replay. This covers a repeated key. Response loss was simulated separately.
- Offline client tests cover pagination, local quota management, transient errors, unsafe writes, scheduling dates and a lost successful response.
- Offline development replay passed 300/300 outcome checks after corrections to English address parsing and Tamil intent detection. It does not measure translation quality or verify real deliveries.
- To exercise both evaluator routes with real sandbox writes, first run the probe, then run `node tools/check-eval.mjs`. It uses the same HTTP handler as the Worker and five new synthetic NDRs. A repeat invocation resumes from its local state. Cached results are not new tests. This does not test the hosted URL.
- The sandbox reused one phone number across synthetic shipments in the test tenant. A new shipment created after STOP was correctly suppressed. Do not clear opt-outs. Run `node tools/check-eval.mjs --isolated` for a separate test tenant with STOP last. Subsequent invocations reuse that tenant. All live checks stay under the ignored .local directory. The offline checker test uses a temporary directory and mock network.
- To inspect prepaid status read-only, run `node tools/inspect-prepaid.mjs` with the same optional `--isolated` flag. It omits shipment identifiers, free-text event details and payment URLs. A second timeline event alone does not establish a payment-mode change.
- Pending work includes polling, the operator and customer interfaces, hosting, evaluation against the deployed URL and load checks. Voice calls are out of scope on the current free budget.

See [discovery](docs/discovery.md) and [architecture](ARCHITECTURE.md).

## AI usage log

22 December 2026 — ChatGPT/Codex inspected the supplied data, drafted discovery and the infrastructure proposal, and generated the transport client, contract probe and tests. The participant ran the live probe in PowerShell. The initial review compared the redacted report with the API brief and exercised simulated failures offline. The full application has yet to be validated.

22 December 2026 — ChatGPT/Codex implemented the local intent classifier, language templates, confirmation policy, encrypted case snapshots, quota handling, scheduler, evaluator endpoints and tests. The first replay passed 276/300. Inspecting failures exposed mixed-script characters and extra address prefixes. After fixes the replay passed 300/300. The runtime uses a small local nearest-neighbour classifier for ambiguous requests and deterministic controls for writes. No external LLM receives chat data.

22 December 2026 — The first five live sandbox checks verified scheduling, return, address and opt-out. The prepaid case went to an operator. A participant-run read-only check showed PREPAID_PENDING with PAYMENT_LINK_SENT while shipment status remained NDR. ChatGPT/Codex corrected the state handling and the test fixture. The regression suite checks Tamil confirmation, lost responses, conflicting evidence and duplicate replies. Pending payments stay outside resolved metrics.
