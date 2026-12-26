[![Relay — Failed delivery recovery](docs/media/relay.webp)](https://relay-ndr-rescue.relaydesk-0e64f771.workers.dev)

<p align="center">
  <strong><a href="https://relay-ndr-rescue.relaydesk-0e64f771.workers.dev">Open live demo ↗</a></strong>
  &nbsp; · &nbsp; <a href="docs/discovery.md">Client brief &amp; goals</a>
  &nbsp; · &nbsp; <a href="ARCHITECTURE.md">Architecture</a>
  &nbsp; · &nbsp; <a href="test">Tests</a>
</p>

Each returned parcel costs the brand **₹150–₹200** in freight. Relay helps customers fix a failed delivery in English, Hindi, Hinglish or Tamil, then records the confirmed change in the transport system.

## Change a delivery in 30 seconds

Open the [practice desk](https://relay-ndr-rescue.relaydesk-0e64f771.workers.dev) → **Aarav Mehta** → **Customer chat**. No login. The shipments are fictional and writes are simulated.

| You send | What to look for |
| --- | --- |
| `Subah kar do` | Relay replaces the evening proposal with morning and asks again in Hinglish. |
| `Haan, sahi hai` | The timeline shows one verified morning booking. |

## What if the booking succeeds but the reply disappears?

[![A lost reply triggers a retry with the same key and payload. The transport system creates one booking.](docs/media/retry.svg)](test/tms.test.mjs)

Relay saves the operation **before** sending it. Retries reuse its ID. If Relay still cannot verify the result, a person reviews the case and the customer sees a handoff message. [See the failure test](test/tms.test.mjs) · [Follow the write](src/service.mjs)

| Evidence | What it measures |
| --- | --- |
| [**5/5 live checks**](tools/check-eval.mjs) | Fresh sandbox shipments through both public evaluator routes. Each timeline recorded one failure and one action. |
| [**57 tests passing**](test) | Includes concurrent confirmations, opt-out during takeover and lost replies. |
| [**300/300 outcomes**](tools/replay.mjs) | Supplied development conversations. Hidden-case accuracy is unknown. |
| [**2,000 NDRs imported**](docs/discovery.md) | Sandbox volume. Actual delivery requires carrier confirmation. |

<details>
<summary><strong>Feature status and two more demos</strong></summary>

- **Chat** supports English, Hindi, Hinglish and Tamil. Correct an address, check pincode serviceability, reschedule, request a prepaid link or confirm a return. STOP suppresses outreach. Silence gets one reminder, then a handoff.
- **Ask Relay** answers operational questions using the current page. Ask “Who needs review first?”, open the suggested shipment and ask “Was this confirmed?”. It can explain a case but cannot write to the TMS.
- **Brand rules** control tone, languages and allowed actions. In **New scenario**, choose **Cash unavailable** and **Pilot Direct**. Ask to pay online. The cash-only policy routes the conversation to an operator.
- **Insights** shows outcomes on the current page. Select an outcome, issue or language to open the matching shipments. On a fresh demo, enter ₹12 spend and one confirmed delivery. Two accepted actions cost ₹6 each. The single rescue costs ₹12, above the client's ₹10 review threshold.
- **Limits** include a web chat instead of a production WhatsApp connection, manual carrier reconciliation and no outbound voice calls. A payment link stays pending until payment can be verified.

</details>

<details>
<summary><strong>Run locally, test logins and deployment</strong></summary>

Use Node.js 24. Practice and offline tests need no package installation, credentials or model account.

```sh
node --no-warnings --test
node --no-warnings tools/serve.mjs
```

Open [localhost:8787](http://127.0.0.1:8787/). Practice is the public test workspace. For a private sandbox, set `OPS_TOKEN` and `TMS_API_KEY` on the server, then enter only the operator token in the workspace menu. Use different tenants for operations and evaluation.

See [.env.example](.env.example) for settings and [deployment instructions](ARCHITECTURE.md#deployment) for Cloudflare Workers and D1.

</details>

<details>
<summary><strong>Reproduce the evaluation</strong></summary>

With Python 3, Node.js 24 and the organizer's unmodified archive, run

```sh
python tools/replay.py "path/to/dellivery_pack_v1.zip"
node tools/challenge.mjs
```

The [replay](tools/replay.mjs) checks the outcome, write count, confirmations and relevant payload fields. The 300 cases contain 130 distinct customer turn sequences. The agent never sees the labels.

The [additional challenge set](tools/challenge.mjs) covers 25 fictional conversations per language. The first run passed 96/100. After fixing four phrasing gaps all 100 passed. Both sets are development evidence.

The [live harness](tools/check-eval.mjs) exercises [both evaluator endpoints](ARCHITECTURE.md#evaluator-contract). On 26 December, release [d59270d](https://github.com/SNB-777/ndr-rescue/commit/d59270d) passed five fresh sandbox checks after tenant creation recovered. Independent shipment reads verified an evening reattempt, a prepaid link with payment still pending, a return, an address correction and STOP. The opted-out conversation stayed silent on a follow-up message.

</details>

<details>
<summary><strong>AI usage log</strong></summary>

| Date | Assistance and checks |
| --- | --- |
| 22 Dec | ChatGPT and Codex helped analyse the pilot, build the workflow, design the console and generate the courier illustration. Sandbox readback exposed a pending payment link, so the desk now separates link issuance from payment. |
| 23 Dec | Codex traced a reminder backlog, batched database reads and added a test for overlapping scheduler runs. The deployed scheduler processed eight updates in a sampled minute. |
| 26 Dec | Codex helped test multilingual corrections, brand policies and cost calculations. Replay exposed six Hindi abuse regressions. Reordering the checks restored all 300 outcomes. Codex prepared the documentation and retry diagram. Further checks caught generic write acknowledgements, ambiguous consent and decorated STOP commands. Regression tests cover all three. |
| 26 Dec | Codex authored the additional challenge cases and implemented Ask Relay, explicit language selection and a customer handoff button. Browser checks covered queue priority, a Tamil switch and takeover. |
| 26 Dec | Codex built interactive outcome charts. Local browser checks compared issue, language and outcome counts with the matching shipments in the desk. |

At runtime a [local classifier](src/interpret.mjs) helps route unclear language. It cannot approve a write. No customer messages go to an external language model.

</details>

---

**India AI Open** · Forward Deployed Engineer · Build · Dellivery NDR Rescue
