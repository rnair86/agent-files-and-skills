// Adds the destructive-command guard to each installed agent's config. Safe to re-run.
// Usage: bun setup/wire-hooks.mjs [--runtime bun|node] [--dry-run]
// Only touches tools whose config folder already exists. Backs up every file before changing it.
import { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DRY = process.argv.includes("--dry-run");
const runtimeIndex = process.argv.indexOf("--runtime");
const runtime = runtimeIndex < 0 ? "node" : process.argv[runtimeIndex + 1];
if (!["bun", "node"].includes(runtime)) throw new Error("--runtime must be bun or node");
const HOME = homedir();
const WIN = process.platform === "win32";
const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const GUARD = join(HOME, ".agents", "hooks", "guard.mjs").replaceAll("\\", "/");
const XDG = process.env.XDG_CONFIG_HOME || join(HOME, ".config");
const STAMP = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
const cmd = (format) => `${runtime} "${GUARD}" --format ${format}`;
const hasGuard = (x) => JSON.stringify(x ?? null).includes("guard.mjs");

// Update only commands written by this installer, preserving other hook settings.
function updateRuntime(value) {
  if (!value || typeof value !== "object") return false;
  let changed = false;
  for (const [key, child] of Object.entries(value)) {
    if ((key === "command" || key === "commandWindows") && typeof child === "string") {
      const match = child.match(/^(?:node|bun) "([^"]*[/\\]\.agents[/\\]hooks[/\\]guard\.mjs)" --format (claude|codex|cursor|agy|muse)$/);
      if (match) {
        const updated = `${runtime} "${match[1]}" --format ${match[2]}`;
        if (updated !== child) { value[key] = updated; changed = true; }
      }
    } else if (updateRuntime(child)) changed = true;
  }
  return changed;
}

// Each JSON edit returns true if it changed cfg.
const jsonEdits = [
  {
    tool: "Claude Code", dir: join(HOME, ".claude"), file: join(HOME, ".claude", "settings.json"),
    edit(cfg) {
      const list = ((cfg.hooks ??= {}).PreToolUse ??= []);
      if (hasGuard(list)) return false;
      list.unshift({ matcher: "Bash|PowerShell", hooks: [{ type: "command", command: cmd("claude"), timeout: 10, onFailure: "block" }] });
      return true;
    },
  },
  {
    tool: "Codex", dir: join(HOME, ".codex"), file: join(HOME, ".codex", "hooks.json"),
    edit(cfg) {
      const list = ((cfg.hooks ??= {}).PreToolUse ??= []);
      if (hasGuard(list)) return false;
      const hook = { type: "command", command: cmd("codex"), statusMessage: "Checking command safety", timeout: 10 };
      if (WIN) hook.commandWindows = cmd("codex");
      list.unshift({ matcher: "Bash", hooks: [hook] });
      return true;
    },
  },
  {
    tool: "Cursor (hooks)", dir: join(HOME, ".cursor"), file: join(HOME, ".cursor", "hooks.json"),
    edit(cfg) {
      cfg.version ??= 1;
      const list = ((cfg.hooks ??= {}).beforeShellExecution ??= []);
      if (hasGuard(list)) return false;
      list.unshift({ command: cmd("cursor"), timeout: 10, failClosed: true });
      return true;
    },
  },
  {
    tool: "Cursor (deny list)", dir: join(HOME, ".cursor"), file: join(HOME, ".cursor", "cli-config.json"), mustExist: true,
    edit(cfg) {
      const deny = (((cfg.permissions ??= {}).deny ??= []));
      const add = ["Shell(pkill)", "Shell(killall)"].filter((r) => !deny.includes(r));
      deny.push(...add);
      return add.length > 0;
    },
  },
  {
    tool: "Antigravity", dir: join(HOME, ".gemini"), file: join(HOME, ".gemini", "config", "hooks.json"),
    edit(cfg) {
      if (cfg["agent-guard"]) return false;
      cfg["agent-guard"] = { PreToolUse: [{ matcher: "run_command", hooks: [{ type: "command", command: cmd("agy"), timeout: 10 }] }] };
      return true;
    },
  },
  {
    tool: "Muse Code", dir: join(XDG, "muse"), file: join(XDG, "muse", "settings.json"), mustExist: true,
    edit(cfg) {
      const list = ((cfg.hooks ??= {}).PreToolUse ??= []);
      if (hasGuard(list)) return false;
      list.unshift({ matcher: "^(shell|exec_command|bash)$", hooks: [{ type: "command", command: cmd("muse") }] });
      return true;
    },
  },
];

function write(file, text) {
  if (DRY) return;
  mkdirSync(dirname(file), { recursive: true });
  if (existsSync(file)) copyFileSync(file, `${file}.bak-${STAMP}`);
  writeFileSync(file, text);
}

for (const t of jsonEdits) {
  if (!existsSync(t.dir)) { console.log(`skip     ${t.tool}: not installed`); continue; }
  if (t.mustExist && !existsSync(t.file)) { console.log(`skip     ${t.tool}: ${t.file} not found`); continue; }
  let cfg = {};
  if (existsSync(t.file)) {
    try { cfg = JSON.parse(readFileSync(t.file, "utf8").replace(/^﻿/, "")); }
    catch { console.log(`MANUAL   ${t.tool}: ${t.file} is not plain JSON. Add the snippet from README by hand.`); continue; }
  }
  const runtimeChanged = updateRuntime(cfg);
  const configChanged = t.edit(cfg);
  if (!runtimeChanged && !configChanged) { console.log(`ok       ${t.tool}: already wired`); continue; }
  write(t.file, JSON.stringify(cfg, null, 2) + "\n");
  console.log(`${DRY ? "would add" : "added   "} ${t.tool}: ${t.file}`);
}

// Plain file copies: Codex prefix rules and the OpenCode plugin.
const copies = [
  { tool: "Codex (rules)", dir: join(HOME, ".codex"), from: join(REPO, "hooks", "codex-guard.rules"), to: join(HOME, ".codex", "rules", "agent-guard.rules") },
  { tool: "OpenCode", dir: join(XDG, "opencode"), from: join(REPO, "hooks", "opencode-plugin.js"), to: join(XDG, "opencode", "plugins", "agent-guard.js") },
];
for (const c of copies) {
  if (!existsSync(c.dir)) { console.log(`skip     ${c.tool}: not installed`); continue; }
  const src = readFileSync(c.from, "utf8");
  if (existsSync(c.to) && readFileSync(c.to, "utf8") === src) { console.log(`ok       ${c.tool}: up to date`); continue; }
  write(c.to, src);
  console.log(`${DRY ? "would copy" : "copied  "} ${c.tool}: ${c.to}`);
}

if (!DRY) console.log("\nCodex: run `codex`, then `/hooks` to trust the new PreToolUse hook. Restart any running agent sessions.");
