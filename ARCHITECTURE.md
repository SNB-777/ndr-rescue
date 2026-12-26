# How Relay handles a failed delivery

[Live desk](https://relay-ndr-rescue.relaydesk-0e64f771.workers.dev) · [Project overview](README.md) · [Discovery](docs/discovery.md)

One Cloudflare Worker serves the desk, customer chat and evaluator. All three use the same [conversation workflow](src/service.mjs). A separate transport adapter lets reviewers try a shipment without changing a sandbox record.

```mermaid
flowchart TD
  A[Minute scheduler] -->|Poll open NDRs| T[Transport sandbox]
  A -->|New cases and due reminders| W[Conversation workflow]
  B[Customer chat and ops desk] <--> W
  C[Evaluator endpoints] <--> W
  W <--> D[(D1 case journal)]
  W -->|Practice| P[Simulated transport]
  W -->|Confirmed operation| X[TMS client]
  X -->|Stable operation key| T
  T -->|Response or readback| X
```

## Why a retry doesn't create a second booking

Consider a customer who changes an evening delivery to morning. The courier system accepts the booking, but its response never reaches Relay.

1. **Replace the proposal.** [The agent](src/agent.mjs) asks for the revised date and slot. A rejection clears the draft. Confirmation rechecks the brand policy and the IST calendar, which permits today through three days ahead, excluding Sunday.
2. **Save before sending.** [The service](src/service.mjs) records the operation ID and payload in the case. A conditional version update lets only one concurrent confirmation claim that version.
3. **Reuse the operation.** [The client](src/tms.mjs) retries transport failures and 5xx responses with backoff and jitter. It sends the same body and `Idempotency-Key`. The TMS must honor that key. If execution stops mid-write, the scheduler can resume the saved operation after three minutes.
4. **Check the result.** Relay checks the response and, when necessary, reads the shipment. An uncertain outcome goes to the desk. The agent cannot announce success while the outcome is uncertain.

[Lost-response test](test/tms.test.mjs) · [Concurrent confirmations and restart recovery](test/flow.test.mjs)

## Where AI is useful

[Language interpretation](src/interpret.mjs) combines rules with a small local nearest-neighbour classifier. For unclear requests it compares character trigrams against authored examples using the Dice coefficient. It abstains below 0.44 similarity or when the top two labels differ by less than 0.10. A match can trigger a question or human review. Only the confirmed workflow can authorize a shipment change.

Local inference keeps customer text out of third-party model prompts. Unfamiliar phrasing is the trade-off. The [development replay](tools/replay.mjs) includes repeated phrases, so [separate challenge tests](test/guardrails.test.mjs) cover rejected time slots, payment negation and language changes.

## Operator questions

[Ask Relay](public/assistant.js) runs in the browser. It matches a limited set of questions to summaries of the current page, ignoring free-text messages. It uses status and event types to explain write evidence and sorts handoffs by uncertain writes first, then oldest activity. Questions never leave the tab. Opening a suggested shipment is the only navigation action. The assistant cannot issue TMS commands. Its ten most recent answers disappear when the dialog closes.

Customers can request a language directly. A switch discards the previous proposal and asks again in the requested language. Brand restrictions and STOP still apply.

## Operational decisions

| Situation | Decision |
| --- | --- |
| No reply | One reminder after 30 minutes. After another 30 minutes of silence, hand off. |
| Customer says STOP | Suppress further contact locally and request TMS opt-out, including during takeover. Escalate uncertain sync. |
| Human takeover | Clear the proposal and reminder. Record new messages without bot replies. Handback requires fresh confirmation. |
| Cash unavailable | A payment link means payment is pending. The TMS owns the link. Relay stores no payment URL and counts no rescue. |
| Restricted brand | [Profiles](src/brands.mjs) set tone, languages and allowed actions. The server takes the brand from the TMS. Only practice allows a browser selection. |
| Pilot reporting | [Insights](public/cost.js) uses the current page. Accepted reattempts and address changes are a proxy. Cost per confirmed rescue requires spend and carrier-confirmed deliveries for that group. |

## Data model

[SQLite locally and D1 in deployment](src/store.mjs) share the [same schema](migrations). Short conversations fit in one AES-GCM encrypted snapshot. Updating a case rewrites its snapshot, a trade-off that favors simple recovery over long chat histories.

| Table | Purpose |
| --- | --- |
| `cases` | Unique tenant and NDR identity. The encrypted snapshot contains the shipment, scoped credential, messages, proposals, pending operation and timeline. Indexed status, due time and version support scheduling and concurrency. |
| `suppressed` | Tenant-scoped contact digest and opt-out time. A missing phone falls back to the AWB. |
| `quota` | Atomic rolling request reservations and a shared cooldown per tenant. Retries count toward 30 requests per minute. HTTP 429 respects `Retry-After`. |
| `feed_cursor` | Page and revision per operator tenant. A failed page stays eligible. The last page wraps to the first. |

**Capacity limit.** The scheduler imports at most three records and processes eight due actions per minute. Six actions cover three new silent customers at steady state. A cold import of 2,000 records takes at least 667 minutes. The pilot cannot promise 30-minute outreach during that backlog. In a rollout, use authenticated push events for fresh failures and reserve polling for reconciliation.

## Evaluator contract

Set `ENABLE_EVAL=true` on the server. The deployed hooks are enabled. Use a dedicated sandbox key separate from operator and practice data.

| POST route | Request | Response |
| --- | --- | --- |
| `/api/eval/conversations` | `{"awb":"…","tms_api_key":"…"}` | `{"conversation_id":"…","messages":[{"text":"…"}]}` |
| `/api/eval/conversations/{id}/messages` | `{"text":"…"}` | `{"messages":[{"text":"…"}]}` |

The first route looks up the open NDR. The second waits for the turn and any write-back. Suppressed conversations can return an empty messages array.

<details>
<summary><strong>Check the sandbox with synthetic shipments</strong></summary>

Run `node --no-warnings tools/check-eval.mjs --isolated` for the local handler. For the deployed Worker, set `RELAY_DEPLOYED_ORIGIN` to your own Relay workers.dev URL without a trailing slash and run `node --no-warnings tools/check-eval.mjs --deployed`.

These commands create sandbox data and perform writes. The harness checks the resulting shipment independently and runs STOP last because the sandbox can reuse a synthetic phone number. Repeated runs reuse saved results. A cached check is historical evidence.

</details>

## Deployment

1. Use Node.js 24 and run `npm ci`. Run `npm run cf:init` once to provision a dedicated sandbox tenant and generate private credentials. Protect `.local/worker-secrets.json`. Changing `CASE_SECRET` makes previous cases unreadable.
2. Run `npm run cf:local` to test the Worker on port 8795. Run `npm run cf:check` for a dry run.
3. Run `npx wrangler login` and `npx wrangler whoami`. On a fresh account, create a database with `npx wrangler d1 create relay-ndr --update-config=false`. Set the `DB` binding in [wrangler.jsonc](wrangler.jsonc) to your own database ID. Reuse it for subsequent deployments.
4. Run `npm run cf:deploy` to apply migrations and publish the Worker, assets, secrets and minute schedule. Check `/health`, practice, the operator workspace and both evaluator routes.

Keep `.local/`, `.dev.vars`, raw pilot files and credentials out of Git. Only the operator token belongs in the private desk login. Never enter a TMS key into public practice chat.
