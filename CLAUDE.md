@AGENTS.md

# Project rules

- Claude writes the code; Lucca decides, reviews and checks by hand. Explanations to Lucca are in Portuguese.
- Everything in the repository (code, comments, commits, docs, UI) is in English.
- Take-home exercise, 3-5 focused hours: one small finished workflow. Remove before adding.
- Decision rules are pure functions in `src/requests/`, never inside components. Write a failing test first.
- Fictional data only. Never turn missing information into a fact, or present a rule as a prediction.
- `npm run check` must pass before a commit. Push, PR, merge and deploy need Lucca's explicit yes.
- Record in `notes/ai-log.md` what AI produced. Only Lucca fills in Lucca's own checks.
