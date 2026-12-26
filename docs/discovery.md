# Dellivery NDR rescue pilot

## Who needs what

The 40-person Gurugram desk calls customers from a spreadsheet after a failed delivery. It reaches about 35%, sometimes after the courier has already marked a return. Each return costs the brand ₹150–200 in freight. Customers need a quick way to correct the problem in their own language. Couriers need one correct instruction on their next run. Desk staff need to see the evidence, take over difficult cases and avoid duplicating work. Operations leadership needs to measure returns, successful retries and cost.

## What the pilot data changes

The pack contains 2,000 distinct COD shipments. The 757 unreachable cases warrant a direct slot question. For the 462 address issues, the remark indicates a pincode mismatch (176), missing house number (151) or missing landmark (135). Collect all three and check serviceability before confirmation. A future intake could use courier remarks to ask for the missing field first. The other reports cover future delivery (270), refusal (266) and unavailable cash (245).

There are 613 missing language preferences. Offer a language choice and adapt to the reply. There are 1,015 second-attempt records, but the file has only one event per shipment. It cannot tell us why the previous attempt failed or authorize automatic returns. The 300 labelled chats contain just 130 distinct sequences of customer messages, including silence. Test corrections, mixed intents and language changes separately.

## Scope and guardrails

Poll the TMS and confirm changes in English, Hindi, Hinglish or Tamil web chat. Verify each write. The 30-minute outreach target is at risk during bulk imports. At three shipments per minute the initial 2,000 take over 11 hours. A delivery date must be within today through three days ahead in India, excluding Sundays. Only the TMS can issue a prepaid link. Clarify a disputed order once and respect confirmed refusal. End abuse politely. For silence send one reminder, then hand off. Stop automation on takeover. Suppress proactive contact immediately on opt-out, even when TMS confirmation is pending. The examples expect a single immediate acknowledgement. Confirm the acknowledgement policy and reminder timing with the client before real messaging.

Do not promise refunds, discounts or free delivery. Keep identifiers and addresses out of model inputs and logs. Reuse one operation key after a lost reply. Escalate unresolved writes without claiming success. No courier assignment, automatic second-failure returns, payment collection, live phone calls or cross-order address retention in this pilot.

## Measurement

| Measure | Definition and decision |
| --- | --- |
| Outreach | Fraction of eligible new failures sent a message within 30 minutes of the attempt. Target 100%. Report late imports separately. |
| Reach | Fraction of contacted cases that reply. Compare to the 35% phone baseline after aligning the observation window. |
| Resolution | Target median under 2 hours from failed attempt to verified outcome. The desk measures from import. Report intake delay separately. |
| Returns | RTO rate = returned shipments / eligible COD shipments for the same brands and period. Confirm the baseline denominator with operations. Target below 24% from 31% in four weeks. |
| Reattempt success | Delivered reattempts / completed reattempts, target above 70%. Requires downstream outcomes. |
| Cost | Attributable messaging, inference, hosting and handling cost / verified rescued shipments. Review above ₹10. Report separate cost per accepted recovery action while delivery outcomes are missing. |

In week one, reconcile writes against shipment timelines daily. Review duplicate bookings, incorrect dates, messages after opt-out, overdue outreach and handoffs with the desk lead. Pause the affected automation on a confirmed unsafe action. A scheduled delivery alone cannot establish freight savings.

Sources are the supplied client brief, kickoff transcript, event feed and labelled conversation pack.
