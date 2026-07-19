# Review findings

This folder stores **session reports** generated during the production readiness review.

## Naming

| File | When created |
|------|----------------|
| `session-01-report.md` | After Session 01 Pass 1 (audit) |
| `session-02-report.md` | After Session 02 Pass 1 |
| `session-03-report.md` | After Session 03 Pass 1 |
| `session-04-report.md` | After Session 04 Pass 1 |
| `session-05-report.md` | After Session 05 Pass 1 |
| `session-06-report.md` | After Session 06 Pass 1 |
| … | … |

Update the same file after Pass 2 with fix status and validation results.

## Report template

Each report should follow this structure:

```markdown
# Session NN — Report

**Date:** YYYY-MM-DD
**Pass:** 1 (audit) | 2 (fixes)
**Reviewer:** agent | stakeholder

## Summary
(2–3 sentences)

## Findings

| ID | Severity | File | Summary | Status |
|----|----------|------|---------|--------|
| SNN-001 | blocker | path | … | open / fixed / wontfix |

## Commands run

| Command | Result |
|---------|--------|
| npm run lint | pass / fail |

## Stakeholder approval (non-technical)

- [ ] Decision/risk reviewed (no code review required)
- [ ] Approved fix IDs for this pass (list IDs)
- [ ] Validation evidence accepted (`test`/`build`/session checks)
- [ ] Ready for next session
```

Do not commit secrets or `.env` contents in reports.
