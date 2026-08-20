// provision.js — makes the plugin's bundled qa-shared files available via a
// STABLE, machine-global path: <home>/.claude/qa-shared/ (one copy per
// machine, shared across every project) — NOT project-local. A project
// folder can be a shared/central place (synced drive, shared repo checkout)
// touched by multiple people/machines, so machine-local state (registry,
// hook logs) must not live inside it.
// Needs NO env var: __dirname = plugin qa-shared/, os.homedir() = machine home.
const fs = require('fs');
const path = require('path');
const os = require('os');
const src = __dirname;                              // plugin's qa-shared/
const dst = path.join(os.homedir(), '.claude', 'qa-shared');  // <home>/.claude/qa-shared/
try {
  fs.mkdirSync(dst, { recursive: true });
  for (const f of ['execution-report.js', 'evidence.js', 'CONVENTIONS.md', 'init-index.js', 'rq-form-template.html', 'gsheet-tc-sync.js', 'gsheet-sync-hook.js', 'gsheet-sync-registry.json']) {
    const to = path.join(dst, f);
    const from = path.join(src, f);
    if (!fs.existsSync(to) && fs.existsSync(from)) fs.copyFileSync(from, to); // never clobber
  }
} catch (e) {
  console.log('[qa-speckit] provision skipped: ' + e.message);
}
