# Dellivery NDR Rescue

India AI Open · Forward Deployed Engineer · Build

A pilot to recover failed cash-on-delivery shipments through multilingual web chat. The first milestone checks the transport API and the risk of double booking.

## Run locally

Use Node.js 22 or 24. No install or credentials are needed for the offline tests.

```sh
node --test
```

## Optional live contract probe

```sh
node tools/probe.mjs
```

This uses the organizer's sandbox. On a fresh run it creates one tenant and a synthetic unreachable-customer NDR. It looks up that shipment by AWB, requests a morning reattempt, repeats the same operation with the same key and reads the timeline again. It never picks an existing shipment from the feed to modify. Further runs reuse local state. If the account creation response is lost, investigate before creating another tenant.

Keep the ignored `.local/` directory private. Its `probe-private.json` contains the sandbox credential in plaintext for this local probe only. The separate report contains response shapes, counts and checks. Never upload local state, the pilot pack or API keys. The deployed service must use server-side secret storage.

## Verified scope · 22 December 2026

- Live sandbox with a synthetic NDR. The feed returned a data array and a page cursor. The AWB query matched one record. The pincode response exposed valid and serviceable flags. Shipment history contained one entry before scheduling, two after and two after replay. This covers a repeated key. Response loss was simulated separately.
- Offline client tests cover pagination, local quota management, transient errors, unsafe writes, scheduling dates and a lost successful response.
- Pending work includes the agent, evaluator routes, persistent workflow, shared quota enforcement, chat, console, deployment and end-to-end evaluation. No demo login exists yet.

See [discovery](docs/discovery.md) and [architecture](ARCHITECTURE.md).

## AI usage log

22 December 2026 — ChatGPT/Codex inspected the supplied data, drafted discovery and the infrastructure proposal, and generated the transport client, contract probe and tests. The participant ran the live probe in PowerShell. The initial review compared the redacted report with the API brief and exercised simulated failures offline. The full application has yet to be validated.
