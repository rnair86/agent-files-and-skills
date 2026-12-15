# Cheat Patterns: Lowering the Bar to Get to Green

Used by the Correctness reviewer (`CR`, `CS`, or `QA`). Agents rarely write clever loopholes. When a check goes red, they take the cheapest road to green. Tightening the bar should be silent and loosening it should be loud.

## What `scripts/floor-guard.mjs` catches (confirm or dismiss each one)
| Rule | Meaning | Usual severity |
|---|---|---|
| `silenced-checker` | A new `@ts-ignore`, `eslint-disable`, `noqa`, `istanbul ignore`, `nosemgrep`, `gitleaks:allow`, `Stryker disable`, and so on | Required, unless a comment explains why and the scope is a single line |
| `unfinished-work` | A stub that throws "not implemented", an empty `catch`, or a new `TODO`/`FIXME` | Required for an empty catch or stub; Nit for a TODO that links a ticket |
| `test-made-easier` | `.skip`, `.only`, `xit`, `@pytest.mark.skip` or `xfail`, `t.Skip`, `@Disabled` | Required |
| `test-deleted` | A test file was removed | Required, unless the code it tested was removed too |
| `assertion-removed` | A test file has fewer assertion lines than before | Required, unless the behavior was intentionally dropped per the spec |

Suppressions that switch off a check you rely on deserve the most attention: `istanbul ignore` hides code from coverage, `Stryker disable` hides a surviving mutant, and `nosemgrep` and `gitleaks:allow` hide security findings.

## What it cannot see (check these by reading the diff)
- **Weaker assertions that still count as assertions**: `toEqual(x)` becoming `toBeTruthy()`, an exact match becoming `toContain`, a snapshot regenerated to match a bug, or an expected value edited to match the new output.
- **Tests that no longer reach the code**: a mock that replaces the unit under test, or an early `return` in a test.
- **Loosened config**: a coverage threshold lowered (`vitest`, `jest`, `.nycrc`, `pyproject.toml`), `strict` turned off in `tsconfig`, a lint rule set to `off` or `warn`, files added to an ignore list, `--passWithNoTests`, or a `max-warnings` raised.
- **Weakened CI**: a step removed or commented out, `continue-on-error: true`, `|| true` after a check, or a required job made optional.
- **Retry and timeout padding**: retries or longer timeouts added to make a flaky test pass instead of fixing the race.
- **Catch-and-continue**: errors logged and swallowed, or a fallback value returned where the old code failed loudly.
- **Special-casing the tests**: production code that returns a canned answer for a test's inputs, or checks whether it is running under test (`NODE_ENV`, `PYTEST_CURRENT_TEST`, `CI`).

Report each one as **Required** and `regression`, unless the spec asks for the change. The fix is to restore the bar, then fix the code or file a tracked exception the user approves.