#!/usr/bin/env node
// Shared destructive-command guard for CLI coding agents.
// Single source of truth: ~/.agents/hooks/guard.mjs
// Usage (as a hook): node guard.mjs --format <claude|codex|cursor|agy|muse>  < hook-payload.json
// Usage (manual test): node guard.mjs --check "git reset --hard"

// A rule matches only where a command starts: line start, after ; & | ( { or a quote,
// optionally behind sudo/env/xargs/etc. This avoids hits like `rg pkill src/`.
const START = String.raw`(?:^|[;&|(){}\n"'\x60]|\$\()\s*(?:(?:sudo|doas|nohup|time|exec|env|command|xargs|then|do|else)\s+(?:-\S+\s+)*)*(?:\S*[\\/]|"[^"\n]*[\\/])?`;
const SEG = String.raw`[^;&|\n]*`; // rest of the same command segment

const RULES = [
  ["git reset --hard", String.raw`git(?:\.exe)?"?\s${SEG}\breset\b${SEG}--hard\b`, ""],
  // --force-with-lease is blocked too: agents run `git fetch` often, which refreshes the lease and makes it as unsafe as --force.
  ["git push --force", String.raw`git(?:\.exe)?"?\s${SEG}\bpush\b${SEG}(?:--force\b|--force-with-lease\b|--force-if-includes\b|\s-[a-zA-Z]*f[a-zA-Z]*\b|\s\+[^\s;&|]+)`, ""],
  ["git clean -f", String.raw`git(?:\.exe)?"?\s${SEG}\bclean\b${SEG}(?:\s-[a-zA-Z]*f|--force\b)`, ""],
  ["git branch -D", String.raw`git(?:\.exe)?"?\s${SEG}\bbranch\b${SEG}(?:\s-[a-zA-Z]*D\b|--delete\s${SEG}--force\b|--force\s${SEG}--delete\b)`, ""],
  ["recursive rm", String.raw`rm\b${SEG}(?:\s-[a-zA-Z]*[rR]|--recursive\b)`, ""],
  ["Remove-Item -Recurse", String.raw`(?:remove-item|ri|del|erase|rd|rmdir|rm)\b${SEG}\s-r(?:e(?:c(?:u(?:r(?:s(?:e)?)?)?)?)?)?\b`, "i"],
  ["cmd rd/del /s", String.raw`(?:rd|rmdir|del|erase)\b${SEG}\s\/s\b`, "i"],
  ["find -delete", String.raw`find\b${SEG}(?:\s-delete\b|-exec\s+rm\b)`, ""],
  [".NET recursive delete", String.raw`\[(?:System\.)?IO\.Directory\]::Delete\(`, "i"],
  ["pkill", String.raw`pkill\b`, ""],
  ["killall", String.raw`killall\b`, ""],
  ["kill via pgrep", String.raw`kill\s${SEG}\bpgrep\b`, ""],
  ["xargs kill", String.raw`xargs\s+(?:-\S+\s+)*kill\b`, ""],
  ["Stop-Process by name", String.raw`(?:stop-process|spps|kill)\b${SEG}\s-(?:n|na|nam|name|processname)\b`, "i"],
  ["Get-Process | Stop-Process", String.raw`(?:get-process|gps|ps)\s${SEG}\|\s*(?:stop-process|spps|kill)\b`, "i"],
  ["taskkill /IM", String.raw`taskkill(?:\.exe)?\b${SEG}\/im\b`, "i"],
].map(([name, body, flags]) => ({ name, re: new RegExp(START + "(?:" + body + ")", flags) }));

// Returns the rule name that blocks `command`, or null if it is allowed.
export function check(command) {
  const text = Array.isArray(command) ? command.join(" ") : String(command ?? "");
  for (const { name, re } of RULES) if (re.test(text)) return name;
  return null;
}

export function reasonFor(rule) {
  return `Blocked by ~/.agents/hooks/guard.mjs (${rule}). This is destructive. Do not retry or work around it. Ask the user to run it themselves or to approve another approach.`;
}

// Pull the shell command out of each tool's hook payload.
function extractCommand(p) {
  return p?.tool_input?.command ?? p?.tool_input?.cmd // Claude, Codex, Muse
    ?? p?.toolCall?.args?.CommandLine // Antigravity run_command
    ?? p?.command // Cursor beforeShellExecution
    ?? "";
}

// Print the deny in the shape each tool expects.
function deny(format, reason) {
  switch (format) {
    case "cursor":
      process.stdout.write(JSON.stringify({ permission: "deny", user_message: reason, agent_message: reason }));
      return process.exit(0);
    case "agy":
      process.stdout.write(JSON.stringify({ decision: "deny", reason }));
      return process.exit(0);
    case "muse":
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } }));
      return process.exit(0);
    default: // claude, codex: exit 2 + reason on stderr
      process.stderr.write(reason + "\n");
      return process.exit(2);
  }
}

function allow(format) {
  if (format === "cursor") process.stdout.write(JSON.stringify({ permission: "allow" }));
  else if (format === "agy") process.stdout.write(JSON.stringify({ decision: "allow" }));
  // claude, codex, muse: empty stdout means "no objection"
  process.exit(0);
}

async function main() {
  const args = process.argv.slice(2);
  const at = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);

  if (args.includes("--check")) {
    const rule = check(at("--check"));
    console.log(rule ? `BLOCK (${rule})` : "allow");
    return process.exit(rule ? 1 : 0);
  }

  const format = at("--format") ?? "claude";
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  raw = raw.replace(/^﻿/, ""); // some Windows hosts prepend a BOM
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return deny(format, "Guard could not parse the hook payload, so the command was blocked.");
  }
  const rule = check(extractCommand(payload));
  return rule ? deny(format, reasonFor(rule)) : allow(format);
}

// Run main() only when executed directly, not when imported (OpenCode plugin, tests).
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
const norm = (f) => { try { f = realpathSync(f); } catch {} return process.platform === "win32" ? f.toLowerCase() : f; };
if (process.argv[1] && norm(process.argv[1]) === norm(fileURLToPath(import.meta.url))) main();
