---
name: write-ticket
description: Use when creating or rewriting a Jira ticket or GitHub issue. Produces a self-contained implementation blueprint with story points.
---

# Write a Ticket

Write for an implementer with zero codebase context (a junior dev or a small model). Never leave file locations, decisions, or edge cases implied. If anything is unclear, ask the user before creating the ticket.

## Required Sections (in order)
1. **Title:** starts with a verb.
2. **To-Do:** 1-3 sentences on the exact task.
3. **Context:** 1-3 sentences on the user need, bug impact, or business goal.
4. **Target Files & Components:** exact paths, modules, functions, or tables. If a path is unknown, give the layer and naming convention.
5. **Implementation Plan:** numbered steps with data shapes, API contracts, validation rules, error handling, and the helpers to reuse.
6. **Out of Scope:** what not to touch.
7. **Acceptance Criteria:** Given/When/Then scenarios for the happy path, invalid input, and edge cases.
8. **Verification:** the tests to add or update, plus the local CLI commands.
9. **Dependencies:** links, prerequisites, blocking tickets.
10. **Story Points:** `1|2|3|5` + one-sentence justification.

## Story Points
- **1:** copy or config tweak, or a single-file fix with existing tests.
- **2:** a few files following an existing pattern.
- **3:** multiple layers (e.g. handler + service + tests) with clear specs.
- **5:** complex logic, a new integration, or a schema migration.
- **8+:** never create it. Split it into sequential 1-3 point tickets first.

## Self-Check (all must be yes)
- Could a small model implement this without asking a question?
- Are all types, field names, HTTP status codes, and error messages stated?
- Is it 5 points or fewer?

## Plan Review (3+ points)
Before creating the ticket, get one read-only review of the draft from a different model family (see `agent-routing`). The reviewer looks for missing edge cases, wrong file targets, and unstated assumptions. Fix valid findings first.
