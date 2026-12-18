# Publish Evidence

## GitHub PR or Issue

GitHub has no public API to attach binary files to PR comments. Publish sanitized artifacts to an orphan `proof/<id>` branch in the same repository before opening the PR.

1. Resolve `<repo-root>` from the primary checkout (`git worktree list --porcelain`, first `worktree` line) so the proof worktree is never nested inside a feature worktree. Run `git fetch origin`, then open `<repo-root>/.worktrees/proof-<id>`:
   - Matching worktree exists: reuse it (do not remove it in step 4).
   - Local branch `proof/<id>` exists without a worktree: `git -C <repo-root> worktree add <repo-root>/.worktrees/proof-<id> proof/<id>`.
   - Remote `origin/proof/<id>` exists only: `git -C <repo-root> worktree add --track -b proof/<id> <repo-root>/.worktrees/proof-<id> origin/proof/<id>`.
   - Neither exists: `git -C <repo-root> worktree add --orphan -b proof/<id> <repo-root>/.worktrees/proof-<id>`.
2. Copy only inspected, sanitized artifacts from `<proof-dir>` into `<repo-root>/.worktrees/proof-<id>/`, preserving paths relative to `<proof-dir>` so run-specific artifacts remain distinct. Never copy secrets, tokens, cookies, or unredacted logs.
3. Commit and push from `<repo-root>/.worktrees/proof-<id>/`:
   - `git add -A`
   - `git commit -m "chore(proof): publish verification evidence for <id>"`
   - `git push -u origin proof/<id>`
   - Record `<proof-sha>` with `git rev-parse HEAD`.
4. If step 1 created `<repo-root>/.worktrees/proof-<id>`, remove it (`git -C <repo-root> worktree remove <repo-root>/.worktrees/proof-<id>`). Keep the remote `proof/<id>` branch intact so commit-SHA links remain valid after merge.
5. Format every published reference with `<proof-sha>` and the artifact's relative path as `<file>`:
   - Screenshots and images (inline embed): `![<label>](https://github.com/<owner>/<repo>/blob/<proof-sha>/<file>?raw=true)`
   - Logs and other files (durable link): `[<file>](https://github.com/<owner>/<repo>/blob/<proof-sha>/<file>)`
6. Replace every local artifact path in the evidence table with its published link or embed. Reuse existing `<proof-sha>` links when published artifacts are current; after a post-PR refresh, push a new commit to `proof/<id>` and update the PR body with the new `<proof-sha>` links. If `proof/<id>` cannot be pushed (for example, repository permissions or branch protection), stop and report the exact error instead of opening the PR with local paths.

## Jira

Attach sanitized files through the Jira MCP or the Jira REST attachments endpoint. When the change also has a GitHub PR with published `proof/<id>` artifacts, reuse those `<proof-sha>` links in the retrospective if Jira attachments are unavailable.

## Logs

Paste only the relevant lines (the request, the response, and key log lines for that call) in the PR inside a collapsed `<details>` block. Publish the full redacted `.log` file as above and link it next to the excerpt so reviewers can verify the full output.
