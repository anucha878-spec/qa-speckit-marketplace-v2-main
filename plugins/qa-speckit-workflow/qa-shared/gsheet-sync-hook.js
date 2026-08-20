/**
 * ~/.claude/qa-shared/gsheet-sync-hook.js — GENERIC PostToolUse hook, reusable by
 * ANY feature in ANY project on this machine. Lives at the machine-global home
 * (one copy shared by every project — NOT inside any single project's own
 * `.claude/`), so a project folder that is itself a shared/central place
 * (synced drive, shared repo checkout) never gets machine-local state written
 * into it.
 *
 * Fires on every Edit/Write across every project. No-ops instantly (exit 0, zero
 * cost) unless the touched file matches ".../spec-kit/<feature>/qa/03-test-cases.md".
 * The project root (REPO_ROOT) is derived from that matched file's own path, not
 * from this script's location — see the match logic below. When it matches, looks
 * up <feature> in gsheet-sync-registry.json (feature-folder-name -> wrapper script
 * path, resolved relative to that project's REPO_ROOT) and runs that feature's own
 * sync-tcs-to-sheet.js wrapper (single source of config truth stays in the wrapper
 * — this hook only routes). NOTE: the registry is global across all projects on
 * this machine — two different projects that happen to use the same feature-folder
 * name would collide on one registry key; not namespaced by project root today.
 *
 * A feature with no registry entry is silently skipped — not every feature has
 * Step 03b sync wired up, and that's not an error condition.
 *
 * To onboard a new feature: build its wrapper (see playwright/cenpay-register/
 * sync-tcs-to-sheet.js for the ~10-line reference calling ~/.claude/qa-shared/gsheet-tc-sync.js),
 * then add one line to gsheet-sync-registry.json. No hook code changes needed.
 *
 * PERSISTENT LOG (added 2026-07-23): every match-triggering invocation (skip/success/
 * failure) is appended to gsheet-sync.log next to this file, one line per run. This
 * is the only durable record of whether the async background sync actually fired —
 * asyncRewake results are not otherwise recoverable after the fact, so an agent (or
 * user) checking "did it actually sync?" later must tail this log, not guess.
 */
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

// qa-shared/ now lives at the machine-global <home>/.claude/qa-shared/ (shared by
// every project), so REPO_ROOT can no longer be derived from __dirname (that would
// resolve to the home directory's parent, not any particular project). Instead it
// is derived per-invocation from the touched file's own path (captured below).
const REGISTRY_PATH = path.join(__dirname, 'gsheet-sync-registry.json');
const LOG_PATH = path.join(__dirname, 'gsheet-sync.log');

function appendLog(line) {
  try {
    const stamp = new Date().toISOString();
    fs.appendFileSync(LOG_PATH, `[${stamp}] ${line}\n`);
  } catch { /* logging must never break the hook itself */ }
}

let input = '';
process.stdin.on('data', (d) => { input += d; });
process.stdin.on('end', () => {
  let payload;
  try { payload = JSON.parse(input || '{}'); } catch { process.exit(0); }

  const filePath = (payload.tool_input && payload.tool_input.file_path) || '';
  const normalized = filePath.replace(/\\/g, '/');
  const m = normalized.match(/^(.*?)\/?spec-kit\/([^/]+)\/qa\/03-test-cases\.md$/);
  if (!m) process.exit(0); // not a Step 03 test-case file — no-op, no cost (not logged, too noisy)

  const REPO_ROOT = m[1] || process.cwd(); // prefix before "spec-kit/" = the project this edit happened in
  const feature = m[2];
  let registry = {};
  try { registry = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8')); } catch { /* no registry yet */ }
  const wrapperRel = registry[feature];
  if (!wrapperRel) {
    appendLog(`SKIP  feature=${feature} tool=${payload.tool_name || '?'} reason=not-registered-in-gsheet-sync-registry.json`);
    process.exit(0); // feature has no Step 03b sync wired up yet — silently skip
  }

  appendLog(`START feature=${feature} tool=${payload.tool_name || '?'} wrapper=${wrapperRel}`);
  try {
    const out = execSync(`node "${wrapperRel}"`, {
      cwd: REPO_ROOT,
      env: { ...process.env, NODE_PATH: 'playwright/node_modules' },
      encoding: 'utf8',
      timeout: 110000,
    });
    const tail = out.trim().split('\n').slice(-6).join('\n');
    appendLog(`OK    feature=${feature} tail="${tail.replace(/\n/g, ' | ')}"`);
    console.log(`[gsheet-sync-hook] ${feature}/03-test-cases.md changed → Google Sheet auto-synced OK.\n${tail}`);
    process.exit(0);
  } catch (e) {
    const detail = (e.stdout || '') + (e.stderr || e.message || '');
    appendLog(`FAIL  feature=${feature} detail="${detail.trim().replace(/\n/g, ' | ').slice(0, 500)}"`);
    console.error(`[gsheet-sync-hook] ${feature}/03-test-cases.md changed → SHEET SYNC FAILED:\n${detail}`);
    process.exit(2); // asyncRewake: surface this failure back to the agent
  }
});
