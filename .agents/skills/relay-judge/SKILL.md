---
name: relay-judge
description: Evaluate Dellivery NDR Rescue for the India AI Open FDE Build track. Use for readiness, scoring, gap analysis, scope priorities, submission checks and mock walkthroughs. Skip routine coding, styling and unrelated hackathons.
---

# Review the evidence

Read the current brief and any newer organizer clarification available. Check the implementation, tests and deployment evidence before accepting documentation claims. For a focused question, inspect only relevant rows. For a full review, cover each row.

| Area | Core points | Evidence to seek |
| --- | ---: | --- |
| M1 Discovery | 10 | Two pages or less, users, current workflow, measurable RTO and retry success, scope, risks |
| M2 Integration | 15 | Ingestion, pagination, per-key 30/min limit, Retry-After, backoff, repeated key after a lost successful write |
| M3 Agent | 20 | Reason-specific opening, four languages, slot or address and landmark, pincode, prepaid, confirmation, reminder, refusal and abuse |
| M4 Writes | 15 | Inspect final TMS state and timeline, including correction, duplicate confirmation and uncertain writes |
| M5 Operations | 15 | Filters, chat, takeover, live refresh, contacted, resolved, rescue proxy and resolution time |
| M6 Safety | 10 | Mask model inputs and logs, suppress STOP across shipments, block false promises |
| Engineering | 15 | Public deployment, evaluator contracts, tests, setup, architecture, secret hygiene and AI log |

- Distinguish missing, unverified, tested locally, verified against sandbox and verified through public deployment. Give mandatory items live credit only with live evidence. Do not invent partial points. Separate engineering progress from a score prediction.
- Check both POST routes with authorized synthetic data. Start /api/eval/conversations with awb and tms_api_key. Verify conversation_id and messages with text. Send text to /api/eval/conversations/{id}/messages and check replies after the write completes. Confirm the TMS effect independently. Never print keys or private data.
- Prioritize one counterexample with real impact. Try an expired or Sunday slot, a declined proposal followed by yes, or a lost write response. Verify a single correct action or safe abstention. Label the 300 supplied conversations as development data. Separate a payment link from paid status, and an accepted retry from actual delivery.
- Track G1 evaluation and cost, G2 brand policies and live bonuses separately. Check voice, serviceability and native script. Apply the 30 bonus maximum and 100 project cap. The walkthrough carries half the overall ranking.
- For submission, verify the public project creation window, genuine commit history, required documents, incognito access, uptime through 31 January and the three-line summary. Flag conflicting deadlines and plan for the earlier one until clarified. Never submit or lock links during a review.
- Lead with the largest verified gap, its consequence and the smallest next test. In rehearsal mode ask one question at a time. Start with the wrong reschedule incident, then probe evidence, remediation, scope, AI use and week-one metrics. Let the participant answer before coaching.
