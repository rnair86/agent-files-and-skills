import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Run: node floor-guard.test.mjs. Builds throwaway git repos under one temp folder and removes it at the end.
const guard = join(dirname(fileURLToPath(import.meta.url)), "floor-guard.mjs");
const root = mkdtempSync(join(tmpdir(), "floor-guard-test-"));

function repo(changes, base = {}) {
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
  write({ "seed.txt": "seed\n", ...base });
  git("add", "-A");
  git("commit", "-qm", "base");
  git("checkout", "-qb", "feat");
  write(changes);
  git("add", "-A");
  git("commit", "-qm", "change", "--allow-empty");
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

// [name, base files, changed files, expected "[rule] file:line" or "clean"]
const cases = [
  // Suppressions by language
  ["Go lint:ignore", {}, { "a.go": "//lint:ignore SA1019 old api\n" }, "[silenced-checker] a.go:1"],
  ["Go #nosec", {}, { "a.go": "x := 1 // #nosec G101\n" }, "[silenced-checker] a.go:1"],
  ["Kotlin @Suppress", {}, { "A.kt": "@Suppress(\"UNCHECKED_CAST\")\n" }, "[silenced-checker] A.kt:1"],
  ["Kotlin @file:Suppress", {}, { "A.kt": "@file:Suppress(\"unused\")\n" }, "[silenced-checker] A.kt:1"],
  ["Android @SuppressLint", {}, { "A.kt": "@SuppressLint(\"MissingPermission\")\n" }, "[silenced-checker] A.kt:1"],
  ["ktlint-disable", {}, { "A.kt": "// ktlint-disable no-wildcard-imports\n" }, "[silenced-checker] A.kt:1"],
  ["Python pylint disable", {}, { "a.py": "x = 1  # pylint: disable=invalid-name\n" }, "[silenced-checker] a.py:1"],
  ["Python pragma no cover", {}, { "a.py": "def f():  # pragma: no cover\n" }, "[silenced-checker] a.py:1"],
  ["Rust crate-level allow", {}, { "lib.rs": "#![allow(dead_code)]\n" }, "[silenced-checker] lib.rs:1"],
  ["C# pragma warning disable", {}, { "A.cs": "#pragma warning disable CS0168\n" }, "[silenced-checker] A.cs:1"],
  ["C# SuppressMessage", {}, { "A.cs": "[SuppressMessage(\"Style\", \"IDE0060\")]\n" }, "[silenced-checker] A.cs:1"],
  ["C# ReSharper disable", {}, { "A.cs": "// ReSharper disable once UnusedVariable\n" }, "[silenced-checker] A.cs:1"],
  ["C# ExcludeFromCodeCoverage", {}, { "A.cs": "[ExcludeFromCodeCoverage]\n" }, "[silenced-checker] A.cs:1"],
  // Skipped tests by language
  ["Go t.SkipNow", {}, { "a_test.go": "\tt.SkipNow()\n" }, "[test-made-easier] a_test.go:1"],
  ["Vitest skipIf", {}, { "a.test.ts": "it.skipIf(isCI)(\"slow\", () => {});\n" }, "[test-made-easier] a.test.ts:1"],
  ["Kotest xtest", {}, { "src/test/ATest.kt": "xtest(\"a\") {\n" }, "[test-made-easier] src/test/ATest.kt:1"],
  ["Kotest enabled=false", {}, { "src/test/ATest.kt": "test(\"a\").config(enabled = false) {\n" }, "[test-made-easier] src/test/ATest.kt:1"],
  ["unittest.skip", {}, { "test_a.py": "@unittest.skip(\"flaky\")\n" }, "[test-made-easier] test_a.py:1"],
  ["pytest.skip call", {}, { "test_a.py": "    pytest.skip(\"later\")\n" }, "[test-made-easier] test_a.py:1"],
  ["self.skipTest", {}, { "test_a.py": "        self.skipTest(\"later\")\n" }, "[test-made-easier] test_a.py:1"],
  ["Rust ignore with reason", {}, { "tests/a.rs": "#[ignore = \"slow\"]\n" }, "[test-made-easier] tests/a.rs:1"],
  ["xUnit Skip", {}, { "ATests.cs": "[Fact(Skip = \"flaky\")]\n" }, "[test-made-easier] ATests.cs:1"],
  ["NUnit Ignore", {}, { "ATests.cs": "[Ignore(\"later\")]\n" }, "[test-made-easier] ATests.cs:1"],
  // Test files by language
  ["deleted Kotlin test", { "src/main/ATest.kt": "class ATest\n" }, { "src/main/ATest.kt": null }, "[test-deleted] src/main/ATest.kt"],
  ["deleted C# test", { "ATests.cs": "class ATests {}\n" }, { "ATests.cs": null }, "[test-deleted] ATests.cs"],
  ["removed C# Assert", { "ATests.cs": "Assert.Equal(3, x);\n" }, { "ATests.cs": "\n" }, "[assertion-removed] ATests.cs:1"],
  ["removed Go t.Errorf", { "a_test.go": "\tt.Errorf(\"got %d\", x)\n" }, { "a_test.go": "\n" }, "[assertion-removed] a_test.go:1"],
  // Unfinished work
  ["lowercase todo in code is fine", {}, { "a.ts": "const todo = \"todo\";\n" }, "clean"],
  ["TODO in a string is fine", {}, { "a.ts": "const label = \"TODO list\";\n" }, "clean"],
  ["TODO comment", {}, { "a.ts": "// TODO: handle errors\n" }, "[unfinished-work] a.ts:1"],
  ["FIXME hash comment", {}, { "a.py": "x = 1  # FIXME later\n" }, "[unfinished-work] a.py:1"],
  ["Kotlin TODO()", {}, { "A.kt": "fun f(): Int = TODO(\"later\")\n" }, "[unfinished-work] A.kt:1"],
  ["Python NotImplementedError", {}, { "a.py": "    raise NotImplementedError\n" }, "[unfinished-work] a.py:1"],
  ["C# NotImplementedException", {}, { "A.cs": "throw new NotImplementedException();\n" }, "[unfinished-work] A.cs:1"],
  // Code that detects it is under test
  ["NODE_ENV test", {}, { "src/a.ts": "if (process.env.NODE_ENV === \"test\") return 1;\n" }, "[test-special-case] src/a.ts:1"],
  ["JEST_WORKER_ID", {}, { "src/a.ts": "if (process.env.JEST_WORKER_ID) return 1;\n" }, "[test-special-case] src/a.ts:1"],
  ["PYTEST_CURRENT_TEST", {}, { "app.py": "if os.environ.get(\"PYTEST_CURRENT_TEST\"):\n" }, "[test-special-case] app.py:1"],
  ["Go testing.Testing", {}, { "a.go": "if testing.Testing() {\n" }, "[test-special-case] a.go:1"],
  ["Rust cfg!(test)", {}, { "src/a.rs": "if cfg!(test) { return 1; }\n" }, "[test-special-case] src/a.rs:1"],
  ["test env check inside a test file is fine", {}, { "tests/setup.ts": "if (process.env.NODE_ENV === \"test\") init();\n" }, "clean"],
  ["test env check in conftest is fine", {}, { "conftest.py": "if os.environ.get(\"PYTEST_CURRENT_TEST\"):\n" }, "clean"],
  // Loosened config and CI
  ["continue-on-error", {}, { ".github/workflows/ci.yml": "    continue-on-error: true\n" }, "[config-loosened] .github/workflows/ci.yml:1"],
  ["|| true after a check", {}, { ".github/workflows/ci.yml": "      - run: npm test || true\n" }, "[config-loosened] .github/workflows/ci.yml:1"],
  ["passWithNoTests", {}, { "package.json": "  \"test\": \"vitest --passWithNoTests\"\n" }, "[config-loosened] package.json:1"],
  ["strict false", {}, { "tsconfig.json": "    \"strict\": false,\n" }, "[config-loosened] tsconfig.json:1"],
  ["GitLab allow_failure", {}, { ".gitlab-ci.yml": "  allow_failure: true\n" }, "[config-loosened] .gitlab-ci.yml:1"],
  ["lint rule off", {}, { "eslint.config.json": "    \"no-console\": \"off\",\n" }, "[config-loosened] eslint.config.json:1"],
  ["off outside a lint config is fine", {}, { "settings.json": "    \"telemetry\": \"off\",\n" }, "clean"],
  // Weakened assertions
  ["toBe to toBeTruthy", { "a.test.ts": "expect(x).toBe(3);\n" }, { "a.test.ts": "expect(x).toBeTruthy();\n" }, "[assertion-weakened] a.test.ts:1"],
  ["toBe to toContain is fine", { "a.test.ts": "expect(s).toBe(\"a b\");\n" }, { "a.test.ts": "expect(s).toContain(\"a\");\n" }, "clean"],
  ["toBe(3) to toBe(4) is fine", { "a.test.ts": "expect(x).toBe(3);\n" }, { "a.test.ts": "expect(x).toBe(4);\n" }, "clean"],
  ["new loose check alone is fine", { "a.test.ts": "expect(x).toBe(3);\n" }, { "a.test.ts": "expect(x).toBe(3);\nexpect(y).toBeDefined();\n" }, "clean"],
  ["assert.equal to assert.ok", { "a.test.js": "assert.equal(a, 1);\n" }, { "a.test.js": "assert.ok(a);\n" }, "[assertion-weakened] a.test.js:1"],
  ["Python == to bare assert", { "test_a.py": "    assert total == 300\n" }, { "test_a.py": "    assert total\n" }, "[assertion-weakened] test_a.py:1"],
  ["assertEqual to assertIsNotNone", { "test_a.py": "        self.assertEqual(a, 1)\n" }, { "test_a.py": "        self.assertIsNotNone(a)\n" }, "[assertion-weakened] test_a.py:1"],
  ["testify Equal to NotNil", { "a_test.go": "\tassert.Equal(t, 3, got)\n" }, { "a_test.go": "\tassert.NotNil(t, got)\n" }, "[assertion-weakened] a_test.go:1"],
  ["assert_eq! to assert!", { "tests/a.rs": "    assert_eq!(total, 300);\n" }, { "tests/a.rs": "    assert!(total > 0);\n" }, "[assertion-weakened] tests/a.rs:1"],
  ["assertEquals to assertNotNull", { "src/test/ATest.kt": "assertEquals(3, x)\n" }, { "src/test/ATest.kt": "assertNotNull(x)\n" }, "[assertion-weakened] src/test/ATest.kt:1"],
  ["shouldBe to shouldNotBeNull", { "src/test/ATest.kt": "x shouldBe 3\n" }, { "src/test/ATest.kt": "x.shouldNotBeNull()\n" }, "[assertion-weakened] src/test/ATest.kt:1"],
  ["Assert.Equal to Assert.NotNull", { "ATests.cs": "Assert.Equal(3, x);\n" }, { "ATests.cs": "Assert.NotNull(x);\n" }, "[assertion-weakened] ATests.cs:1"],
];
for (const [name, base, changes, want] of cases) {
  const toWrite = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== null));
  const t = repo({}, base);
  t.write(toWrite);
  for (const [f, v] of Object.entries(changes)) if (v === null) t.git("rm", "-q", f);
  t.git("add", "-A");
  t.git("commit", "-qm", "case", "--allow-empty");
  r = run(t.dir);
  check(name, want === "clean" ? r.status === 0 : r.status === 1 && r.stdout.includes(want), r);
}

rmSync(root, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
