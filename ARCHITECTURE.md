# Architecture decision · pilot

**Status** The local console, evaluator, transport client, persistence, scheduler and operator imports are implemented. [Open the live demo](https://relay-ndr-rescue.relaydesk-0e64f771.workers.dev). Practice needs no login.

Every minute the scheduled handler checks up to eight due cases in one database read, then reads one three-record page for the configured operator tenant. A cursor revision prevents overlapping polls from advancing the same cursor twice. Completed pages advance, failed reads retry on the next tick and the last page wraps to page one. Already imported records are skipped by tenant and NDR ID. Only the operator key participates in automatic imports. This pilot throughput cannot guarantee a 30-minute response to a bulk backlog of 2,000 events. Measure queue age before increasing the batch size.

```mermaid
flowchart TD
  Chat[Customer web chat] --> API[Worker API]
  Eval[Evaluator routes] --> API
  Desk[Operations console] --> API
  Cron[Scheduled polling and reminders] --> Flow[Conversation workflow]
  API --> Flow
  Flow --> D1[(D1)]
  Flow -->|Unclear intent| AI[Local intent classifier]
  Flow -->|Practice only| Fixture[Simulated transport]
  Flow -->|Validated and confirmed operation| Client[TMS client]
  Client --> TMS[Hosted sandbox]
```

## Decisions

Serve the interface as static assets alongside one JavaScript Worker. Use Web APIs shared by Node and Workers. D1 holds the durable workflow. Scheduled events poll a bounded number of pages and pick up due reminders. Prefer this to hosting on an AWS plan ending 16 January, ahead of the required 31 January availability. Keep jobs small and measure CPU and daily query consumption on the free plan. Cache the feed cursor, revisit earlier pages and deduplicate by tenant and NDR because open cases can close during a scan.

Use deterministic rules for opt-out, authorization, confirmation, calendar constraints and writes. A small local nearest-neighbour model compares character trigrams with independently authored phrases using the Dice coefficient. A weak match or a small gap between the leading classes results in abstention. The model may prompt for information or recommend handoff. It cannot issue a write. This keeps phone numbers, addresses and conversations out of external model APIs. The limitation is weak coverage of unfamiliar paraphrases. Compare against a hosted model only if a privacy-safe evaluation demonstrates value.

The SQLite adapter and D1 use the same SQL. Each short case is one encrypted JSON snapshot containing its scoped TMS key, chat, events and pending operation. Only hashed lookup identifiers, status, due time, random ID and version are indexed outside the snapshot. A conditional version update prevents two confirmations committing at once. Scheduled work reclaims unfinished writes after three minutes. A lost response triggers retries with the saved operation ID and a read if needed. A case with uncertain outcome is held for human review. A failed opt-out still suppresses messages locally and needs TMS reconciliation. Both reminder intervals default to 30 minutes pending client confirmation.

## Operator and customer views

The public browser starts a practice session via an HttpOnly cookie. Its synthetic tenant is isolated from the operator sandbox and evaluator. The operator workspace requires an access token and uses a server-side sandbox key. Import by AWB or sync three open reports at a time. The dashboard refreshes every eight seconds when active and shows metrics for the current page of up to 20 cases. The customer chat opens inside the selected case for role-play. Both views read the same persisted history.

Taking over clears the proposed action and reminder. Operator and customer turns are recorded while the agent is paused. Handback starts with no proposal, so an old confirmation is insufficient. A pending write cannot be taken over. An uncertain write requires manual review. STOP takes precedence even during operator control.

## Data model and invariants

| Record | Identity and responsibility |
| --- | --- |
| Tenant | Internal ID, protected credential reference, independent quota and isolated shipment namespace |
| Case | Unique tenant plus NDR ID, AWB, reason, attempt time, mode, workflow version and due reminder |
| Turn | Case, sequence, sender, language and redacted text |
| Proposal | Case version, validated fields and explicit confirmation. Corrections replace stale proposals. |
| Operation | Stable operation ID, case version, action, protected payload, state and attempt count |
| Event | Case sequence, time, actor, event type and safe detail |
| Suppression | Tenant and protected contact identity, effective time and TMS sync state |

The table above describes logical records. The quota table reserves up to 30 attempts over a rolling minute per tenant using an atomic SQL statement. Retries count against the same quota. The standalone transport probe uses a single-process gate.

## Prepaid handoff

After confirmation the agent sends one payment-mode operation. The sandbox can keep the shipment in NDR while setting payment_mode to PREPAID_PENDING. A matching AWB, that mode, and either a link or a PAYMENT_LINK_SENT event verify the request. If the write response lacks evidence, read the shipment before deciding. Inconclusive evidence goes to the desk.

The chat records the requested prepaid outcome for evaluation. The case remains in payment_pending, with no resolution timestamp. It is excluded from completed resolutions, successful payments and verified deliveries. The TMS owns the link. The application never copies it into the chat or event history. A repeat confirmation cannot request a second link. STOP still applies. Automatic follow-up on settlement requires a later TMS status check.

## Evaluator contract

Enable only with the deployment flag. POST /api/eval/conversations accepts awb and tms_api_key, fetches the matching NDR in that tenant and returns conversation_id plus messages. POST /api/eval/conversations/{id}/messages accepts text and waits for the actions for that turn before returning messages. Each reply is an object with a text field. Route both through the same workflow as chat. Isolate evaluator data from public demo views.

## Brand policy and reporting

The server resolves the TMS brand against `src/brands.mjs`. Only fictional practice scenarios let the browser pick a profile. Defaults allow all four supported languages and shipment actions. The illustrative boAt profile uses a warmer greeting. Pilot Direct uses a formal opening and hands unsupported languages or prepaid requests to an operator. A proposal is checked at creation and confirmation. STOP bypasses these restrictions. Profiles are code configuration and require redeployment.

The desk counts verified reattempts and address updates once per resolved case on the current page. Confirmed returns count only toward resolution. Pending payment links count toward neither. The cost calculator divides page spend by accepted actions and separately by the operator's carrier-confirmed delivery count within that group. Missing or zero confirmations cannot establish a rescue cost. Inputs remain in browser memory and clear when the page cohort changes. This is a reconciliation aid, not an estimate of causal RTO reduction.

## Capacity checks

At three events per minute, 2,000 events take at least 667 polls, about 11 hours. Each silent case needs a reminder and a handoff. Eight scheduled updates per minute allow six for steady arrivals and two for catching up under ideal conditions. The TMS allows 30 requests per minute per key. Reserve capacity for interactive turns. Check deployment against [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 quotas](https://developers.cloudflare.com/d1/platform/pricing/) and [model quotas](https://developers.cloudflare.com/workers-ai/platform/pricing/). Measure latency from an incognito browser and replay the evaluation hooks against a separate tenant before submission.
