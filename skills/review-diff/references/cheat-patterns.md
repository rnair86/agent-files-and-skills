# Cheat Patterns: Lowering the Bar to Get to Green

Used by the Correctness reviewer (`CR`, `CS`, or `QA`). Agents rarely write clever loopholes. When a check goes red, they take the cheapest road to green. Tightening the bar should be silent and loosening it should be loud.

## What `scripts/floor-guard.mjs` catches (confirm or dismiss each one)
It reads only added and removed lines, skips Markdown, and knows the common markers for TS/JS, Python, Go, Rust, Kotlin/Java, and C#. A match is a lead, not proof.

| Rule | Meaning | Usual severity |
|---|---|---|
| `silenced-checker` | A new suppression: `@ts-ignore`, `eslint-disable`, `noqa`, `nolint`, `#nosec`, `#[allow(...)]`, `@Suppress`, `#pragma warning disable`, `istanbul ignore`, `nosemgrep`, and so on | Required, unless a comment explains why and the scope is a single line |
| `unfinished-work` | A stub ("not implemented", `todo!()`, Kotlin `TODO()`, `NotImplementedError`, `NotImplementedException`), an empty `catch` or `except: pass`, or a `TODO`/`FIXME` comment | Required for an empty catch or stub; Nit for a TODO that links a ticket |
| `test-made-easier` | A skipped or narrowed test: `.skip`, `.only`, `xit`, `pytest.skip`, `t.Skip`, `#[ignore]`, `@Disabled`, `[Fact(Skip = ...)]`, `[Ignore]` | Required |
| `test-deleted` | A test file was removed | Required, unless the code it tested was removed too |
| `assertion-removed` | A test file has fewer assertion lines than before | Required, unless the behavior was intentionally dropped per the spec |
| `assertion-weakened` | An exact check (`toBe`, `assertEqual`, `assert_eq!`, `assert.Equal`, `shouldBe`) was replaced by a loose one (`toBeTruthy`, `assertIsNotNone`, `assert!(x)`, `NotNil`, `shouldNotBeNull`) in the same test file | Required |
| `test-special-case` | Code outside tests checks for a test runner (`NODE_ENV === "test"`, `JEST_WORKER_ID`, `PYTEST_CURRENT_TEST`, `testing.Testing()`, `cfg!(test)`) | Required |
| `config-loosened` | `continue-on-error: true`, `allow_failure: true`, `|| true`, `--passWithNoTests`, `--no-verify`, `"strict": false`, or a rule set to `off` in a lint config | Required, unless the spec asks for it |

Suppressions that switch off a check you rely on deserve the most attention: `istanbul ignore` hides code from coverage, `Stryker disable` hides a surviving mutant, and `nosemgrep` and `gitleaks:allow` hide security findings.

## What it cannot see (check these by reading the diff)
- **Weaker assertions it has no pattern for**: an exact match becoming `toContain` (often fine, so it is not flagged), a snapshot regenerated to match a bug, or an expected value edited to match the new output.
- **Tests that no longer reach the code**: a mock that replaces the unit under test, or an early `return` in a test.
- **Loosened config it has no pattern for**: a coverage threshold lowered (`vitest`, `jest`, `.nycrc`, `pyproject.toml`), a lint rule set to `warn`, files added to an ignore list, or a `max-warnings` raised.
- **Weakened CI it has no pattern for**: a step removed or commented out, or a required job made optional.
- **Retry and timeout padding**: retries or longer timeouts added to make a flaky test pass instead of fixing the race.
- **Catch-and-continue**: errors logged and swallowed, or a fallback value returned where the old code failed loudly.
- **Special-casing the tests without a runner check**: production code that returns a canned answer for a test's exact inputs, or branches on `CI`.

Report each one as **Required** and `regression`, unless the spec asks for the change. The fix is to restore the bar, then fix the code or file a tracked exception the user approves.