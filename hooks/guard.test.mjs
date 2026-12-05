// Run: node guard.test.mjs   (exits 1 on any failure)
import { check } from "./guard.mjs";

const block = [
  "git reset --hard", "git reset --hard HEAD~1", "git -C repo reset --hard origin/main",
  "cd app && git reset --hard", "bash -lc \"git reset --hard\"", "pwsh -Command \"git reset --hard\"",
  "& \"C:\\Program Files\\Git\\cmd\\git.exe\" reset --hard",
  "git push --force", "git push -f origin main", "git push origin main --force", "git push --force-with-lease",
  "git push origin +main", "git push -uf origin x",
  "git clean -fd", "git clean -xfd", "git clean -f", "git clean --force -d",
  "git branch -D feature", "git branch --delete --force x",
  "rm -rf node_modules", "rm -fr dist", "rm -r build", "sudo rm -Rf /tmp/x", "rm --recursive x",
  "Remove-Item -Recurse -Force dist", "Remove-Item dist -Recurse", "ri -r dist", "rm -r -fo dist",
  "Get-ChildItem x | Remove-Item -Recurse", "rd /s /q build", "rmdir /S build", "del /s *.log",
  "find . -name '*.tmp' -delete", "find . -exec rm {} \;", "[System.IO.Directory]::Delete('x', $true)",
  "pkill -f node", "pkill node", "killall node", "kill $(pgrep -f vite)", "pgrep -f vite | xargs kill",
  "ps aux | grep vite | awk '{print $2}' | xargs kill -9",
  "Stop-Process -Name node", "Get-Process node | Stop-Process", "taskkill /IM node.exe /F", "taskkill /f /im node.exe",
];
const allow = [
  "git status", "git reset HEAD file.txt", "git reset --soft HEAD~1", "git push", "git push -u origin feat/x",
  "git push origin main", "git clean -n", "git clean -nd", "git branch -d merged", "git branch -a",
  "git checkout -b fix/forced-update", "rm file.txt", "rm -f file.txt", "Remove-Item file.txt",
  "rg pkill src/", "grep -r killall docs", "kill 1234", "kill -9 1234", "Stop-Process -Id 1234",
  "taskkill /PID 1234 /F", "npm run format", "pnpm install --frozen-lockfile", "ls -R", "dir /s",
  "git commit -m \"docs: explain force push policy\"", "Get-ChildItem -Recurse", "find . -name '*.ts'",
];

let fail = 0;
for (const c of block) if (!check(c)) { fail++; console.log("MISSED  ", c); }
for (const c of allow) { const r = check(c); if (r) { fail++; console.log("FALSE+  ", c, "->", r); } }
console.log(fail ? `${fail} failure(s)` : `all ${block.length + allow.length} cases pass`);
process.exit(fail ? 1 : 0);
