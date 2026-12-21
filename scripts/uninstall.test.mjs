import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const home = mkdtempSync(join(tmpdir(), 'agent-skills-uninstall-test-'));
const script = join(dirname(fileURLToPath(import.meta.url)), 'uninstall.mjs');
const config = join(home, '.claude', 'settings.json');
const guard = join(home, '.agents', 'hooks', 'guard.mjs').replaceAll('\\', '/');
const original = { other: true, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [
  { type: 'command', command: `bun "${guard}" --format claude` },
  { type: 'command', command: 'other-hook' },
] }] } };
try {
  mkdirSync(dirname(config), { recursive: true });
  writeFileSync(config, JSON.stringify(original));
  const env = { ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: join(home, '.config'), PATH: '', Path: '' };
  function run(...args) {
    const result = spawnSync(process.execPath, [script, ...args], { env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout);
  }
  run('hooks', '--dry-run');
  assert.deepEqual(JSON.parse(readFileSync(config, 'utf8')), original);
  run('hooks');
  const result = JSON.parse(readFileSync(config, 'utf8'));
  assert.equal(result.other, true);
  assert.deepEqual(result.hooks.PreToolUse[0].hooks, [{ type: 'command', command: 'other-hook' }]);
  assert.ok(readdirSync(dirname(config)).some(name => name.startsWith('settings.json.bak-uninstall-')));
  run('hooks');
  assert.ok(existsSync(config));

  const skillsJson = join(home, '.gemini', 'config', 'skills.json');
  const repoSkills = join(dirname(script), '..', 'skills').replaceAll('\\', '/');
  const registered = { other: true, entries: [{ path: repoSkills }, { path: 'D:/elsewhere' }] };
  mkdirSync(dirname(skillsJson), { recursive: true });
  writeFileSync(skillsJson, JSON.stringify(registered));
  run('skills', '--dry-run');
  assert.deepEqual(JSON.parse(readFileSync(skillsJson, 'utf8')), registered);
  run('skills');
  assert.deepEqual(JSON.parse(readFileSync(skillsJson, 'utf8')), { other: true, entries: [{ path: 'D:/elsewhere' }] });
  assert.ok(readdirSync(dirname(skillsJson)).some(name => name.startsWith('skills.json.bak-uninstall-')));
  console.log('Uninstall preview, selective removal, backup, and rerun passed.');
} finally {
  rmSync(home, { recursive: true, force: true });
}
