#!/usr/bin/env node
// floor-guard.mjs: diff-only scan for moves that lower the quality bar.
// Adapted from addyosmani/agent-skills constraint-driven-development/references/floor-guard.md
// (MIT, Copyright (c) 2025 Addy Osmani; see THIRD-PARTY-NOTICES.md at the repo root).
// Usage: node floor-guard.mjs [--base <ref>] [--head <ref>]
// --base defaults to origin/main. Without --head, the working tree and untracked files are scanned.
// Exit: 0 clean, 1 findings, 2 could not run. A 2 never means clean.
// Reports rule + file:line only, never the line text (it may hold a secret).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const argBase = process.argv.indexOf("--base");
const base = argBase > -1 ? process.argv[argBase + 1] : "origin/main";
const bail = (msg) => { console.error("floor-guard: " + msg); process.exit(2); };
if (!base) bail("--base needs a ref");
const argHead = process.argv.indexOf("--head");
const head = argHead > -1 ? process.argv[argHead + 1] : null;
if (argHead > -1 && !head) bail("--head needs a ref");

const git = (args) => {
  try { return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 * 1024 * 1024 }); }
  catch { return null; }
};

const top = git(["rev-parse", "--show-toplevel"])?.trim();
if (!top) bail("not inside a git work tree");
process.chdir(top);

const mergeBase = git(["merge-base", base, head ?? "HEAD"])?.trim();
if (!mergeBase) bail("no merge base between " + base + " and " + (head ?? "HEAD"));

const diff = git(["-c", "core.quotepath=off", "diff", "--no-color", "--no-ext-diff", "--src-prefix=a/", "--dst-prefix=b/", "--unified=0", mergeBase, ...(head ? [head] : []), "--"]);
if (diff === null) bail("could not diff against " + mergeBase);
const untrackedList = head ? "" : git(["-c", "core.quotepath=off", "ls-files", "--others", "--exclude-standard"]);
if (untrackedList === null) bail("could not list untracked files");

const added = [], removed = [], deleted = [];
const pathOf = (s) => s.replace(/^[ab]\//, "").replace(/\t$/, "");
// Markdown is prose: words like TODO or eslint-disable there are not code.
const isMarkdown = (f) => /\.(md|markdown)$/i.test(f);
let file = "", oldFile = "", inHeader = false, oldLine = 0, newLine = 0;
for (const line of diff.split("\n")) {
  if (line.startsWith("diff ")) inHeader = true;
  else if (line.startsWith("@@")) {
    inHeader = false;
    const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (m) { oldLine = Number(m[1]); newLine = Number(m[2]); }
  } else if (inHeader) {
    if (line.startsWith("--- ")) oldFile = pathOf(line.slice(4));
    else if (line.startsWith("+++ ")) {
      const newFile = pathOf(line.slice(4));
      file = newFile === "/dev/null" ? oldFile : newFile;
      if (newFile === "/dev/null") deleted.push(file);
    }
  } else if (line.startsWith("+")) { if (!isMarkdown(file)) added.push({ file, line: newLine, text: line.slice(1) }); newLine++; }
  else if (line.startsWith("-")) removed.push({ file: oldFile, line: oldLine++, text: line.slice(1) });
  else if (line.startsWith(" ")) { oldLine++; newLine++; }
}

// Untracked files count as fully added. Read directly so this works on Windows too.
for (const f of untrackedList.split("\n").filter((f) => f && !isMarkdown(f))) {
  let text;
  try { text = readFileSync(f, "utf8"); } catch { bail("could not read untracked file " + f); }
  if (text.includes("\0")) continue; // binary
  text.split(/\r?\n/).forEach((t, i) => added.push({ file: f, line: i + 1, text: t }));
}

// Covers TS/JS, Python, Go, Rust, Kotlin/Java, and C#. Extend these per ecosystem.
const SUPPRESSIONS = new RegExp([
  /@ts-ignore|@ts-nocheck|@ts-expect-error|eslint-disable|biome-ignore|oxlint-disable/,  // TS/JS
  /#\s*noqa|#\s*type:\s*ignore|#\s*pyright:\s*ignore|#\s*pylint:\s*disable|#\s*pragma:\s*no\s*cover/,  // Python
  /\/\/\s*nolint|\/\/\s*lint:ignore|#nosec/,  // Go
  /#!?\[allow\(/,  // Rust
  /@SuppressWarnings|@(file:)?Suppress\(|@SuppressLint\(|ktlint-disable/,  // Kotlin/Java
  /#pragma\s+warning\s+disable|\[SuppressMessage\(|ReSharper\s+disable|\[ExcludeFromCodeCoverage/,  // C#
  /istanbul ignore|c8 ignore|v8 ignore|nosemgrep|gitleaks:allow|Stryker disable/,  // coverage and scanners
].map((r) => r.source).join("|"));
// TODO and FIXME count only in a comment, so names like `todo` and strings like "TODO list" pass.
const STUBS = /not\s+implemented|unimplemented!\(|todo!\(|\bTODO\(|NotImplementedError|NotImplementedException|(\/\/|\/\*|#|^\s*\*|--\s|<!--).*\b(TODO|FIXME)\b/;
// Matched against runs of added lines, because these usually span more than one.
const EMPTY_HANDLERS = /catch\s*(\(\s*\w*\s*\))?\s*\{\s*\}|except[^:\n]*:\s*pass\b/gi;
const SKIPS = new RegExp([
  /\.(skip|todo|only|skipIf)\s*\(|\bx(it|describe|test|context|should)\s*\(/,  // JS test runners, Kotest
  /@pytest\.mark\.(skip|xfail)|\bpytest\.skip\(|@unittest\.skip|\.skipTest\(/,  // Python
  /\bt\.Skip(Now|f)?\(/,  // Go
  /#\[ignore\b/,  // Rust
  /@Disabled\b|@Ignore\b|\.config\([^)]*enabled\s*=\s*false/,  // Kotlin/Java
  /\bSkip\s*=\s*"|\[Ignore\b|\[Explicit\b/,  // C#
].map((r) => r.source).join("|"));
const ASSERTS = /\b(expect|assert\w*|Assert\.\w+|should\w*|Should|toBe\w*|toEqual|toThrow\w*|require\.\w+|t\.(Errorf?|Fatalf?))\b/;
// An exact check replaced by a loose one, in the same test file.
const EXACT = /\.(toBe|toEqual|toStrictEqual|toMatchObject|toHaveLength|isEqualTo)\(|\bassert\.(equal|strictEqual|deepEqual|deepStrictEqual)\(|\bassert(Equals?|That)\b|\bassert_(eq|ne)!|\b(assert|require)\.(Equal|Equalf|EqualValues|Exactly|JSONEq)\(|\bAssert\.(Equal|AreEqual|Same|AreSame)\(|\bshouldBe\b|\.Should\(\)\.(Be|BeEquivalentTo)\(|^\s*assert\s.*(==|!=)/;
const LOOSE = /\.(toBeTruthy|toBeDefined|toBeFalsy|toBeTypeOf|isNotNull|isTrue)\(|\.not\.(toBeNull|toBeUndefined)\(|\bassert\.ok\(|\bassert\(\s*\w+\s*\)|\bassert(True|False|NotNull|IsNotNone|IsNotNull|IsInstance)\(|\b(assert|require)\.(NotNil|NotEmpty|True|NoError)\(|\bAssert\.(NotNull|True|IsNotNull|IsTrue|NotEmpty)\(|shouldNotBeNull|shouldNotBe\s+null|\.Should\(\)\.(NotBeNull|BeTrue)\(|^\s*assert\s+[^=!<>]*$|\bassert!\((?![^;]*==)[^;]*\)/;
// Production code that behaves differently under a test runner.
const TEST_ENV = /\bprocess\.env\.(JEST_WORKER_ID|VITEST\w*|NODE_TEST_CONTEXT)\b|NODE_ENV\s*[!=]==?\s*["']test["']|["']test["']\s*[!=]==?\s*process\.env\.NODE_ENV|PYTEST_CURRENT_TEST|["']pytest["']\s+in\s+sys\.modules|\btesting\.Testing\(\)|\bcfg!\(test\)/;
const isTestSetup = (f) => /(^|\/)(conftest\.py|setupTests\.\w+)$|(jest|vitest|playwright|karma)\.config\.\w+$/.test(f);
const CONFIG_LOOSENED = /continue-on-error:\s*true|allow_failure:\s*true|\|\|\s*(true|exit 0)\b|--passWithNoTests|--no-verify|"strict"\s*:\s*false|-DskipTests/;
const isLintConfig = (f) => /(^|\/)[^/]*(eslint|biome|oxlint|ruff|golangci|detekt|tslint)[^/]*$/i.test(f);
const LINT_OFF = /["']?[\w@/-]+["']?\s*:\s*(["']off["']|0)\s*,?\s*$/;
const isTest = (f) => /(^|\/)(__tests__|tests?|spec)\//.test(f) || /\.(test|spec)\.|_test\.|(^|\/)test_|_spec\.rb$|(Test|Tests|Spec)\.(kt|kts|java|cs|scala|groovy)$/.test(f);

const findings = [];
const flag = (rule, where) => findings.push({ rule, where });
for (const l of added) {
  const where = `${l.file}:${l.line}`;
  if (SUPPRESSIONS.test(l.text)) flag("silenced-checker", where);
  if (STUBS.test(l.text)) flag("unfinished-work", where);
  if (SKIPS.test(l.text)) flag("test-made-easier", where);
  if (!isTest(l.file) && !isTestSetup(l.file) && TEST_ENV.test(l.text)) flag("test-special-case", where);
  if (CONFIG_LOOSENED.test(l.text) || (isLintConfig(l.file) && LINT_OFF.test(l.text))) flag("config-loosened", where);
}
const blocks = [];
for (const l of added) {
  const block = blocks.at(-1);
  if (block && block.file === l.file && block.line + block.texts.length === l.line) block.texts.push(l.text);
  else blocks.push({ file: l.file, line: l.line, texts: [l.text] });
}
for (const b of blocks) {
  const text = b.texts.join("\n");
  for (const m of text.matchAll(EMPTY_HANDLERS)) {
    const where = `${b.file}:${b.line + text.slice(0, m.index).split("\n").length - 1}`;
    if (!findings.some((f) => f.rule === "unfinished-work" && f.where === where)) flag("unfinished-work", where);
  }
}
for (const f of deleted) if (isTest(f)) flag("test-deleted", `${f} (file deleted)`);
// Net loss only: an edited assertion shows as one removed + one added line, which is fine.
const assertCount = (lines, f) => lines.filter((l) => l.file === f && ASSERTS.test(l.text)).length;
for (const f of new Set(removed.map((l) => l.file))) {
  if (!isTest(f) || deleted.includes(f)) continue;
  const lost = assertCount(removed, f) - assertCount(added, f);
  if (lost > 0) {
    const first = removed.find((l) => l.file === f && ASSERTS.test(l.text));
    flag("assertion-removed", `${f}:${first.line} (base, net ${lost} fewer)`);
  }
  const count = (lines, re) => lines.filter((l) => l.file === f && re.test(l.text)).length;
  const exactLost = count(removed, EXACT) - count(added, EXACT);
  const loose = added.find((l) => l.file === f && LOOSE.test(l.text));
  if (exactLost > 0 && loose) flag("assertion-weakened", `${f}:${loose.line} (net ${exactLost} exact check(s) lost)`);
}

if (findings.length === 0) { console.log("floor-guard: clean"); process.exit(0); }
console.log(`floor-guard: ${findings.length} finding(s)`);
for (const f of findings) console.log(`  [${f.rule}] ${f.where}`);
process.exit(1);