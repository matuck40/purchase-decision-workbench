# Purchase decision workbench

A small app that helps an operations manager compare purchase options, see who decides, and record why. It is built around a fictional professional-services company and uses fictional data only.

## Who it is for

- **Buyer:** the head of operations.
- **Primary user:** an operations manager who handles purchase requests between other tasks.
- **Replaces:** requests scattered through chat, with uneven explanations and a habit of taking the cheapest quote.
- **Outcome:** each request ends in a visible, explained decision, or in a specific question.

## Reviewer walkthrough

The app opens with four seeded requests. No login or setup is needed. **Reset demo** restores them.

1. **Equipment deadline.** Open *Equipment for a new starter*. North is $200 cheaper but arrives 7 days late. Select it: the app asks how the team will cover the gap. Select South, give a reason and send it to Finance, then approve as Finance in the same screen (simulated).
2. **Unclear subscription.** Open *Annual software subscription*. Approval is blocked because the need and tool overlap are unknown. Use the suggested questions to ask for clarification. Over 12 months Starter is $900 and Flexible is $1,200, but Flexible is cheaper for less than 9 months.
3. **Workshop.** Open *Venue for a client workshop*. Loft is $300 cheaper, but it has stairs only and one participant uses a wheelchair.
4. **Small purchase.** Open *Replacement headsets for support* and approve East at $300. The manager decides alone.
5. **Reopening.** Edit those headsets and change East's price to 320. The approval is withdrawn and the original figures stay in the history. Reload: everything is still there.

## The rule

| Situation | Who decides |
|---|---|
| Key information is missing | Nobody yet: ask first |
| Recurring cost, total above $999, or a stated requirement is missed | Finance |
| Everything else, up to and including $999 | The manager |

- **Requirements** are the date, the budget, and step-free access when needed. A cheaper option that misses one stays visible and can be chosen, with a written plan for the gap.
- **Non-refundable terms** are shown as a caution. They do not escalate on their own.
- **Recurring costs** are compared over an assumed 12 months, so $100 a month counts as $1,200.
- **Reopening:** changing a requirement, or the selected option's supplier, price or terms, withdraws the decision. Titles, requester names and unselected options do not. A declined request has no selected option, so changing any option reopens it.

**The important trade-off.** The $999 limit is strict: all three requests from the brief go to Finance. That is more review effort in exchange for more control. The limit is one constant in `src/requests/policy.ts`.

## Proposed success metric

**Median time from request to documented decision.** On its own it would reward fast, unsuitable purchases, so read it together with:

- the share of approvals later reopened or bought with a missed requirement;
- time waiting for clarification, reported separately, so asking a good question never looks like slowness.

To measure it, the history timestamps would need a creation time for each request, and a baseline taken from the current chat process. Nothing has been measured with real users.

## Run locally

Requires Node.js 24.15 or later.

```bash
npm install
npm run dev     # http://localhost:3000
npm run check   # lint, types, tests and build
```

No environment variables or API keys are needed.

## Engineering choices

- **Next.js, React, TypeScript, Tailwind.** The page is static; there is no backend.
- **Rules are plain functions** in `src/requests/`, separate from the screens in `src/components/`, so they are tested without a browser.
- **Browser storage** (`localStorage`) keeps the data. It is checked when loaded: unreadable data is copied aside and replaced with the demo records, with a notice.
- **Money is compared in cents**, and invalid costs are rejected rather than read as zero.
- **History stores a snapshot** of the figures behind each decision, so later edits cannot rewrite it.

## Verification

Automated tests cover the $999 / $999.01 boundary, on time / one day late, on budget / one cent over, invalid costs, missing information, the 12-month comparison, who may act at each stage, reopening, and saved data.

An AI agent also ran the local production build in Chrome, at desktop and phone width: the walkthrough with reloads, invalid prices, the limit boundary, no results, keyboard-only approval and unreadable saved data. This does not replace the checklist below, which is for a person to run on the deployed app.

Manual checklist:

- [ ] Work through the five walkthrough steps, reloading after each decision.
- [ ] Enter 0, -5 and "abc" as a price: each is rejected beside the field.
- [ ] Search for "zzz": the no-results message and **Clear filters** appear.
- [ ] Complete one decision using only the keyboard.

**Not tested:** screen readers, and browsers other than Chrome. There are no automated tests of the screens.

## Known limitations

- Data lives in one browser. There is no sharing, login or real permission check, and Finance is played by the same person.
- The app can tell that a business need is blank, not that it is weak. That judgment stays with the manager.
- Any recurring cost goes to Finance, even $10 a month.
- Delivery is counted from today in calendar days, so a waiting request can become late. That is intended.
- Leaving a form without saving discards the changes.

**Left out on purpose:** supplier integrations, payments, legal review, tax, attachments, supplier or Finance portals, and AI features.

**Next steps:** confirm the $999 limit with real request volumes, add a low threshold for small recurring costs, and record when requests arrive so the metric can be measured.

How AI was used is described in [notes/ai-log.md](notes/ai-log.md). The spec is in [docs/SPEC.md](docs/SPEC.md).
