// Removes this repository's links and managed guard hooks. Never deletes link targets.
import { existsSync, lstatSync, statSync, readlinkSync, readdirSync, readFileSync, writeFileSync, copyFileSync, unlinkSync, rmdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const [component, ...options] = process.argv.slice(2);
if (!['agent-files', 'skills', 'hooks', 'all'].includes(component) || options.some(x => x !== '--dry-run')) throw new Error('Usage: uninstall.mjs agent-files|skills|hooks|all [--dry-run]');
const dry = options.includes('--dry-run');
const home = homedir(), agents = join(home, '.agents');
const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const xdg = process.env.XDG_CONFIG_HOME || join(home, '.config');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const chosen = x => component === 'all' || component === x;
const norm = p => process.platform === 'win32' ? resolve(p).toLowerCase() : resolve(p);
const inside = (base, path) => { const r = relative(norm(base), norm(path)); return r !== '' && r !== '..' && !r.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`) && !isAbsolute(r); };
function removeLink(path, matches) {
  let st;
  try { st = lstatSync(path); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
  if (!st.isSymbolicLink()) return;
  const target = resolve(dirname(path), readlinkSync(path));
  if (!matches(target)) return;
  console.log(`${dry ? 'would remove' : 'removed'} link ${path}`);
  if (!dry) {
    let directory = false;
    try { directory = statSync(path).isDirectory(); } catch { /* A dangling link can still be removed. */ }
    if (process.platform === 'win32' && directory) rmdirSync(path); else unlinkSync(path);
  }
}
function same(path, expected) { return norm(path) === norm(expected); }
if (chosen('agent-files')) removeLink(join(agents, 'AGENTS.md'), p => same(p, join(repo, 'AgentFiles', 'AGENTS.md')));
if (chosen('skills')) {
  for (const root of [join(agents, 'skills'), join(home, '.gemini', 'config', 'skills')]) {
    if (!existsSync(root)) continue;
    for (const name of readdirSync(root)) removeLink(join(root, name), p => inside(join(repo, 'skills'), p));
  }
  const skillsJson = join(home, '.gemini', 'config', 'skills.json');
  if (existsSync(skillsJson)) {
    let config;
    try { config = JSON.parse(readFileSync(skillsJson, 'utf8').replace(/^\uFEFF/, '')); }
    catch { throw new Error(`Cannot safely update ${skillsJson}: invalid JSON`); }
    const entries = config.entries ?? [];
    const kept = entries.filter(e => !(e.path && same(e.path, join(repo, 'skills'))));
    if (kept.length !== entries.length) {
      console.log(`${dry ? 'would update' : 'updated'} ${skillsJson}`);
      if (!dry) {
        copyFileSync(skillsJson, `${skillsJson}.bak-uninstall-${stamp}`);
        writeFileSync(skillsJson, JSON.stringify({ ...config, entries: kept }, null, 2) + '\n');
      }
    }
  }
  const claude = (args) => spawnSync('claude', args, { encoding: 'utf8', shell: process.platform === 'win32' });
  const plugins = claude(['plugin', 'list']);
  if (plugins.error?.code === 'ENOENT') console.log('Claude Code is unavailable; check its plugin installation manually.');
  else if (plugins.status !== 0) console.log('Could not inspect Claude plugins; check rnair-skills@rohit-agent-skills manually.');
  else {
    // agent-skills is the plugin's former name; older installs may still have it.
    for (const id of ['rnair-skills@rohit-agent-skills', 'agent-skills@rohit-agent-skills']) {
      if (!(plugins.stdout || '').includes(id)) continue;
      console.log(`${dry ? 'would uninstall' : 'uninstalling'} Claude plugin ${id}`);
      if (dry) continue;
      const result = claude(['plugin', 'uninstall', id]);
      if (result.status !== 0) throw new Error(`Claude plugin uninstall failed: ${result.stderr || result.error || result.status}`);
    }
  }
  console.log('Claude marketplace registration is retained.');
}
if (chosen('hooks')) {
  const guard = join(agents, 'hooks', 'guard.mjs');
  const isManaged = h => {
    if (!h || typeof h.command !== 'string') return false;
    const m = h.command.match(/^(?:node|bun) "([^"]+)" --format (claude|codex|cursor|agy|muse)$/);
    return !!m && same(m[1], guard);
  };
  function prune(list) {
    if (!Array.isArray(list)) return false;
    let changed = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const entry = list[i];
      if (isManaged(entry)) { list.splice(i, 1); changed = true; continue; }
      if (Array.isArray(entry?.hooks)) {
        const before = entry.hooks.length;
        entry.hooks = entry.hooks.filter(h => !isManaged(h));
        if (entry.hooks.length !== before) { changed = true; if (!entry.hooks.length) list.splice(i, 1); }
      }
    }
    return changed;
  }
  const configs = [
    [join(home, '.claude', 'settings.json'), c => prune(c.hooks?.PreToolUse)],
    [join(home, '.codex', 'hooks.json'), c => prune(c.hooks?.PreToolUse)],
    [join(home, '.cursor', 'hooks.json'), c => prune(c.hooks?.beforeShellExecution)],
    [join(home, '.gemini', 'config', 'hooks.json'), c => { const group = c['agent-guard']; const changed = prune(group?.PreToolUse); if (changed && !group.PreToolUse.length && Object.keys(group).length === 1) delete c['agent-guard']; return changed; }],
    [join(xdg, 'muse', 'settings.json'), c => prune(c.hooks?.PreToolUse)],
  ];
  let remainingReferences = false;
  for (const [path, edit] of configs) {
    if (!existsSync(path)) continue;
    let config;
    try { config = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')); }
    catch { throw new Error(`Cannot safely update ${path}: invalid JSON`); }
    const changed = edit(config);
    if (JSON.stringify(config).includes('guard.mjs')) { remainingReferences = true; console.log(`retained guard link: ${path} still references guard.mjs`); }
    if (!changed) continue;
    console.log(`${dry ? 'would update' : 'updated'} ${path}`);
    if (!dry) { copyFileSync(path, `${path}.bak-uninstall-${stamp}`); writeFileSync(path, JSON.stringify(config, null, 2) + '\n'); }
  }
  for (const [path, source] of [
    [join(home, '.codex', 'rules', 'agent-guard.rules'), join(repo, 'hooks', 'codex-guard.rules')],
    [join(xdg, 'opencode', 'plugins', 'agent-guard.js'), join(repo, 'hooks', 'opencode-plugin.js')],
  ]) {
    if (!existsSync(path)) continue;
    if (readFileSync(path, 'utf8') !== readFileSync(source, 'utf8')) { console.log(`retained modified file ${path}`); continue; }
    console.log(`${dry ? 'would remove' : 'removed'} ${path}`);
    if (!dry) unlinkSync(path);
  }
  if (!remainingReferences) removeLink(join(agents, 'hooks'), p => same(p, join(repo, 'hooks')));
  console.log('Cursor deny-list entries are retained because they may predate this installation.');
}
console.log('Local overrides and backups are retained. Restart agent sessions after changes.');
