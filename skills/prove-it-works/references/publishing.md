# Publish Evidence

## Choose a Publishing Method

Check the available tools for the target destination. When support is uncertain, consult current provider documentation. Use the first supported method:

1. Native attachment through the available MCP.
2. Provider-supported attachment API.
3. Dedicated proof branch with durable artifact links, where supported.

If no method is available, preserve local artifacts and report the blocker.

## Jira

Attach files to the issue through the Jira MCP or the Jira REST attachments endpoint, depending on the selected method.

## GitHub PR or issue

For native or API attachments, use the returned links. For the proof branch fallback, use a dedicated worktree under `.worktrees/` for `proof/<id>`. Reuse the branch and its worktree when available. Copy only inspected, sanitized artifacts into it. Commit and push evidence separately from feature changes. Link to the published commit for a stable reference (`https://github.com/<owner>/<repo>/blob/<commit-sha>/<file>`).

Replace local paths with links or embeds. Update the PR or post the issue comment with the MCP or `gh`.

## Logs

Paste only the relevant lines (the request, the response, the log lines for that call) in the PR inside a collapsed `<details>` block. Keep the full redacted log as a `.log` file and attach or link it as above, so the excerpt can be checked against it.
