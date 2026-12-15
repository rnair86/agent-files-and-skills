import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Run: node floor-guard.test.mjs. Builds throwaway git repos under one temp folder and removes it at the end.
const guard = join(dirname(fileURLToPath(import.meta.url)), "floor-guard.mjs");
const root = mkdtempSync(join(tmpdir(), "floor-guard-test-"));

function repo(changes) {
  const dir = mkdtempSync(join(root, "repo-"));
  const git = (...a) => execFileSync("git", a, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const write = (files) => {
    for (const [f, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      writeFileSync(join(dir, f), text);
    }
  };
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@t");
  git("config", "user.name", "t");
  write({ "seed.txt": "seed\n" });
  git("add", "-A");
  git("commit", "-qm", "base");
  git("checkout", "-qb", "feat");
  write(changes);
  git("add", "-A");
  git("commit", "-qm", "change");
  return { dir, git, write };
}

const run = (dir, ...args) => spawnSync("node", [guard, "--base", "main", ...args], { cwd: dir, encoding: "utf8" });
let failed = 0;
const check = (name, ok, r) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) { failed++; console.log(`     exit=${r.status} ${r.stdout}${r.stderr}`); }
};

let r = run(repo({ "a.js": "try { g() } catch (e) {\n}\n" }).dir);
check("flags a JS empty catch split over lines", r.status === 1 && r.stdout.includes("[unfinished-work] a.js:1"), r);

r = run(repo({ "a.py": "try:\n    g()\nexcept ValueError:\n    pass\n" }).dir);
check("flags a Python except/pass split over lines", r.status === 1 && r.stdout.includes("[unfinished-work] a.py:3"), r);

r = run(repo({ "a.js": "try { g() } catch (e) {\n  log(e);\n}\n" }).dir);
check("allows a catch that does something", r.status === 0, r);

r = run(repo({ "a.js": "try { g() } catch {}\n" }).dir);
check("reports a one-line empty catch once", r.stdout.split("unfinished-work").length === 2, r);

const other = repo({ "a.js": "const x = 1;\n" });
const clean = other.git("rev-parse", "HEAD");
other.write({ "a.js": "// @ts-ignore\n", "u.js": "// @ts-ignore\n" });
r = run(other.dir, "--head", clean);
check("--head ignores the working tree", r.status === 0, r);
r = run(other.dir);
check("without --head the working tree is scanned", r.status === 1 && r.stdout.includes("u.js:1"), r);

other.git("add", "-A");
other.git("commit", "-qm", "dirty");
const dirty = other.git("rev-parse", "HEAD");
other.git("checkout", "-q", "main");
r = run(other.dir, "--head", dirty);
check("--head scans a commit that is not checked out", r.status === 1 && r.stdout.includes("a.js:1"), r);

r = run(other.dir, "--head", "nope");
check("a bad --head cannot run (exit 2)", r.status === 2, r);
r = run(other.dir, "--head");
check("--head without a ref cannot run (exit 2)", r.status === 2, r);

const prose = "Do not use eslint-disable. TODO list app.\n\n```js\ntry { g() } catch {}\n```\n";
r = run(repo({ "docs/guide.md": prose, "README.MD": prose, "notes.markdown": prose }).dir);
check("skips committed Markdown files", r.status === 0, r);

const docs = repo({ "a.js": "const x = 1;\n" });
docs.write({ "draft.md": prose });
r = run(docs.dir);
check("skips untracked Markdown files", r.status === 0, r);

r = run(repo({ "guide.md": prose, "a.js": "// TODO\n" }).dir);
check("still flags code next to Markdown", r.status === 1 && r.stdout.includes("a.js:1") && !r.stdout.includes(".md"), r);

rmSync(root, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
