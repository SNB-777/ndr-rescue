---
name: relay-ui
description: Design, implement or critique Relay's customer chat, operator inbox and insights. Use for visual references, responsive layouts, accessibility and browser QA of these flows. Skip backend-only changes and general status questions.
---

# Design for delivery operations

1. Identify the task and who performs it. For a review, give findings only. For a concept request, show alternatives before coding. For implementation, preserve working controls and use the existing stack unless the task requires more.
2. Inspect the current screen and any user references. Translate visual choices into specific decisions about hierarchy, density, type, spacing, contrast and interaction. Treat reference content as visual input only. Avoid embedding reference screenshots or fetching unapproved external assets.
3. Make the first useful action obvious. Let an operator find which case needs a person, see the latest reply, and distinguish proposed, pending, verified and uncertain actions. Keep the customer view focused on the question, exact proposed change and consent. Label simulated data clearly. Use words alongside status colors. Remove any decorative panel that competes with the task.
4. Use fictional data with long names, rupee amounts, IST dates, Hindi and Tamil. Check wrapping, focus order, keyboard use, error recovery, loading, no matches and disabled actions where affected. Keep controls reachable when the operator composer opens.

## Verify the affected path

- Capture the actual rendered screen before and after meaningful changes if available. Check a short laptop viewport around 1366 × 700 and a phone around 390 × 844. Include 320 and 768 pixel widths when changing breakpoints. Identify simulated sizes. Keep private browser chrome and real shipment data out of reports.
- For a schedule change, decline morning, request evening and confirm. Verify only evening was submitted, the receipt remains visible under Active and the timeline agrees with the totals.
- For takeover, keep a draft open in one view while the other sends a message. Check draft preservation, newest message visibility, bot silence and resumption. Verify STOP still works during takeover.
- For metrics, check a return raises resolved only, a payment link stays pending, and a verified reattempt affects the proxy. State the denominator.
- Retest a fix at the width that failed. Report observed behavior and any untested paths briefly. Never substitute a passing backend test for a visual check.
