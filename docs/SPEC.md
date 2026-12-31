# SPEC: Purchase decision workbench

Status: draft, awaiting Lucca's review · 2026-12-31

## Goal

Help an operations manager reach a proportionate, explained purchase decision, and keep a record of why.

## Context

- **Buyer:** head of operations at a growing professional-services company (fictional).
- **Primary user:** an operations manager handling requests between other tasks.
- **Second actor:** Finance reviews exceptions, simulated in the same interface.
- **Today:** requests arrive in chat with uneven explanations, and picking the cheapest supplier can miss delivery or operational risk.

## Decision rule

1. **Missing information blocks approval.** Business need, a valid budget, a date (equipment and events), tool overlap (subscriptions), participant needs (events), or evidence that an option meets a requirement. The app asks; it does not guess.
2. **Finance decides** when any of these is true:
   - the spend is recurring;
   - the total is above $999;
   - the option misses a stated requirement: late, over budget, or not step-free when that is needed.
3. **Otherwise the manager decides alone**, up to and including $999.

An option that misses a requirement stays visible and selectable, but needs a written plan for covering the gap. A booking that cannot be cancelled is shown as a caution and does not escalate by itself.

Recurring costs are always compared, and tested against the limit, over an assumed 12 months.

## Workflow

- Statuses: Needs decision, Awaiting clarification, With Finance, Approved, Declined.
- Every approval, decline and clarification needs a reason.
- A material edit (requirements, or the selected option's supplier, price or terms) reopens an approved, declined or Finance-stage request. Earlier decisions stay in the history with the figures they were based on.
- Changing the title, the requester or an unselected option does not reopen a decision. A declined request has no selected option, so changing any option reopens it.
- A clarification ends when the last missing fact is filled in, or when the manager records the answer.
- If a missed requirement changes while Finance waits (for example, a longer delay), Finance must ask again instead of approving the old plan.

## Assumptions about the seeded cases

- Dates are relative to the day the demo data is first loaded.
- Workshop: 12 clients, one of whom uses a wheelchair, so step-free access is required.
- Subscription: business need, tool overlap and date are left unknown on purpose.
- A fourth request (headsets, $300) was added to show the manager deciding alone.

## Out of scope

Supplier integrations, legal review, payments, real permissions, login, supplier or Finance portals, tax, attachments, AI features.

## Done when

- The rule boundaries ($999.00 / $999.01, on time / one day late, on budget / one cent over) pass automated tests.
- Each seeded case can be worked through to a recorded outcome, which survives a reload.
- A clarification request never shows as approved, and a price edit reopens an approval.
- Invalid costs are rejected with a message beside the field.
- The core flow is checked on the deployed URL.

## Open decisions

- Proposed by Claude, awaiting Lucca's confirmation: reopening behaviour, the success metric, treating budget and step-free access like a missed deadline, the workshop participants, and the fourth request.
- Hosting provider.
