# Architecture decision · pilot

**Status** Proposed deployment. The transport client and local sandbox probe exist. The remaining components describe the target.

```mermaid
flowchart TD
  Chat[Customer web chat] --> API[Worker API]
  Eval[Evaluator routes] --> API
  Desk[Operations console] --> API
  Cron[Scheduled polling and reminders] --> Flow[Conversation workflow]
  API --> Flow
  Flow --> D1[(D1)]
  Flow -->|Sanitized ambiguity only| AI[Language model]
  Flow -->|Validated and confirmed operation| Client[TMS client]
  Client --> TMS[Hosted sandbox]
```

## Decisions

Serve the interface as static assets alongside one JavaScript Worker. Use Web APIs shared by Node and Workers. D1 holds the durable workflow. Scheduled events poll a bounded number of pages and pick up due reminders. Prefer this to hosting on an AWS plan ending 16 January, ahead of the required 31 January availability. Keep jobs small and measure CPU and daily query consumption on the free plan. Cache the feed cursor, revisit earlier pages and deduplicate by tenant and NDR because open cases can close during a scan.

Use deterministic rules for opt-out, authorization, confirmation, calendar constraints and writes. Evaluate Workers AI and Gemini on sanitized multilingual requests before choosing the model. If redaction is uncertain or a model is unavailable, ask a constrained clarification or hand off. Never send the raw address or a full transcript.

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

For each confirmed operation persist the key and payload before the outbound call. Reuse both across retries and restarts. On ambiguous failure read the shipment and reconcile. Hold unresolved cases for review. Check ownership, opt-out and version before dispatch. Human takeover blocks automated replies and cancels scheduled reminders. Shared per-key admission control is necessary across Worker instances. The local probe's in-memory gate only covers one process.

## Evaluator contract

Enable only with the deployment flag. POST /api/eval/conversations accepts awb and tms_api_key, fetches the matching NDR in that tenant and returns conversation_id plus messages. POST /api/eval/conversations/{id}/messages accepts text and waits for the actions for that turn before returning messages. Each reply is an object with a text field. Route both through the same workflow as chat. Isolate evaluator data from public demo views.

## Capacity checks before deployment

At 50 events per page the initial feed needs 40 calls before retries. The TMS allows 30 requests per minute per key. Reserve capacity for interactive turns. Check deployment against [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 quotas](https://developers.cloudflare.com/d1/platform/pricing/) and [model quotas](https://developers.cloudflare.com/workers-ai/platform/pricing/). Measure latency from an incognito browser and replay the evaluation hooks against a separate tenant before submission.
