// OpenCode plugin: blocks destructive shell commands using the shared guard.
// Install to: ~/.config/opencode/plugins/agent-guard.js
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { check, reasonFor } = await import(pathToFileURL(join(homedir(), ".agents", "hooks", "guard.mjs")).href);

export const AgentGuard = async () => ({
  "tool.execute.before": async (input, output) => {
    if (input.tool !== "bash" && input.tool !== "shell") return;
    const rule = check(output.args?.command);
    if (rule) throw new Error(reasonFor(rule));
  },
});
