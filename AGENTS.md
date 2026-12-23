# NUSGo Agent Guide

Read the linked owner document before exploring or changing the repository. Task-specific user instructions take precedence; if two documents conflict, use the authority in [coding standards](docs/agents/coding-standards.md) and call out the conflict in the handoff.

## Start here

1. [CONTEXT.md](CONTEXT.md) — stable domain and product vocabulary.
2. [docs/project-status.md](docs/project-status.md) — current implementation, limitations and roadmap.
3. [docs/agents/domain.md](docs/agents/domain.md) — single-context layout and ADR guidance.
4. [docs/agents/architecture.md](docs/agents/architecture.md) — module ownership and dependency direction.
5. [docs/agents/coding-standards.md](docs/agents/coding-standards.md) — engineering, verification and handoff rules.
6. [docs/agents/workflow.md](docs/agents/workflow.md) — collaboration lifecycle and preflight guardrails.
7. [docs/agents/issue-tracker.md](docs/agents/issue-tracker.md) and [docs/agents/triage-labels.md](docs/agents/triage-labels.md) — GitHub issue workflow and labels.
8. [docs/agents/task-template.md](docs/agents/task-template.md) — reusable task kickoff prompt.
9. [docs/agents/pr-review.md](docs/agents/pr-review.md) — pull request review and merge rules.

## UI and local work

- [docs/ui/README.md](docs/ui/README.md) — the index of UI behaviour, controls, scales and motion rules.
- [docs/local-services.md](docs/local-services.md) — managed local servers and built previews.
- [.agents/skills/](.agents/skills/) — repository-local Matt Pocock skills; reusable guidance, not application dependencies.
- [skills-lock.json](skills-lock.json) — pinned skill set.

## Document ownership

`CONTEXT.md` owns stable domain and product vocabulary; `docs/project-status.md` owns changing implementation status; `docs/agents/coding-standards.md` owns engineering rules; `docs/ui/README.md` routes UI rules to their single owning document.
