/**
 * .claude/qa-shared/gsheet-tc-sync.js — generic Step 03b Google Sheet sync engine, reusable by ANY feature.
 *
 * Parses a Spec-Kit `03-test-cases.md` (any feature, any screen-prefix TC IDs like TC-S1-001,
 * TC-LOGIN-042, etc.) and full-re-generates a 17-column "Test Checklist" Google Sheet tab from it.
 *
 * Mandatory behaviors baked in (per project convention — see /test-case-generator skill
 * "🔒 4 ข้อบังคับทุกครั้งที่ sync ขึ้น Google Sheet"), NOT configurable off:
 *   1. Wiki-source hyperlink on each group-header row, parsed from
 *      "> 📄 **Wiki source:** [title](url)" lines already present in the md.
 *   2. Full multi-line `\n` verification (Preconditions/Test Steps) BEFORE writing — aborts with a
 *      TC-ID + column report if any field has >=2 numbered/bulleted items but no real newline.
 *   3. Row-height computed with a 1.25x safety margin (Sheets API cannot report true wrapped-render
 *      height — this limitation is always printed, never hidden).
 *   4. Post-write read-back verification (newline / row-height / hyperlink) printed as PASS/FAIL.
 *
 * Usage (per-feature wrapper script):
 *   const { syncTestCasesToSheet } = require('../../.claude/qa-shared/gsheet-tc-sync');
 *   syncTestCasesToSheet({
 *     mdPath: 'D:/.../qa/03-test-cases.md',
 *     spreadsheetId: '...',
 *     tabName: 'Test Checklist-Top',
 *     expectedTcCount: 375,          // optional hard gate; omit to skip the count check
 *     sheetTitle: 'Feature X — Test Checklist',
 *   }).catch(e => { console.error(e); process.exit(1); });
 */
const path = require('path');
const fs = require('fs');
const { google } = require('googleapis');

const DEFAULT_CRED_DIR = path.resolve(__dirname, '../../playwright/credentials');

const DEFAULT_PRIORITY_ORDER = { High: 1, Critical: 1, Medium: 2, Low: 5 };
const DEFAULT_TYPE_MAP = {
  E2E_FLOW_POSITIVE: 'Functional (Happy Path)', E2E_FLOW_NEGATIVE: 'Negative Test',
  EDGE_CASE: 'Edge Case', VALIDATION_TEST: 'Validation', INTEGRATION_TEST: 'Integration',
  STATE_TRANSITION_TEST: 'State Transition', BUSINESS_RULE_TEST: 'Business Logic',
};
const DEFAULT_COLUMN_WIDTHS = [70, 90, 60, 130, 110, 260, 220, 320, 320, 140, 70, 90, 90, 80, 90, 80, 300];
const DEFAULT_HEADER = ['Test Execution Order', 'Test Checklist ID', 'Application', 'Feature', 'Test Case Type',
  'Test Objective', 'Test Condition', 'Test Step', 'Expected Results', 'Test Data',
  'Feature Priority', 'Test Case Priority', 'Test Status', 'Tested By', 'Tested Date', 'Redmine No.', 'Remark'];

function getAuth(credDir) {
  const secretFile = fs.readdirSync(credDir).find(f => f.startsWith('client_secret_4') || f.startsWith('client_secret_1') || f.startsWith('client_secret'));
  const creds = JSON.parse(fs.readFileSync(path.join(credDir, secretFile), 'utf8'));
  const { client_secret, client_id, redirect_uris } = creds.installed || creds.web;
  const auth = new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
  auth.setCredentials(JSON.parse(fs.readFileSync(path.join(credDir, 'token.json'), 'utf8')));
  return auth;
}

function field(block, name) {
  const m = block.match(new RegExp(`\\*\\*${name}:\\*\\*\\s*(.+)`));
  return m ? m[1].trim() : '';
}
function multiField(block, name) {
  const m = block.match(new RegExp(`\\*\\*${name}:\\*\\*([\\s\\S]*?)(?=\\n\\*\\*[A-Z]|\\n---|$)`));
  return m ? m[1].trim() : '';
}

// TC header pattern is generic across features: "### TC-<ANY-SCREEN-PREFIX>-<digits>"
const TC_HEADER_RE = /^### (TC-[A-Za-z0-9]+-\d+)\s*$/;

function parseMarkdown(mdPath) {
  const raw = fs.readFileSync(mdPath, 'utf8');
  const lines = raw.split(/\r\n|\n/);
  const tcs = [];
  let currentGroup = null;
  let currentWikiLink = null;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const tcHeaderMatch = line.match(TC_HEADER_RE);
    if (tcHeaderMatch) {
      let j = i + 1;
      const blockLines = [];
      while (j < lines.length) {
        if (TC_HEADER_RE.test(lines[j])) break;
        if (/^#{1,3} /.test(lines[j])) break;
        blockLines.push(lines[j]);
        j++;
      }
      const block = blockLines.join('\n');
      tcs.push({
        id: tcHeaderMatch[1],
        reqId: field(block, 'Requirement ID'),
        e2eRef: field(block, 'E2E Pattern Reference'),
        title: field(block, 'Title'),
        type: field(block, 'Type'),
        priority: field(block, 'Priority'),
        atomRef: field(block, 'Atom ref'),
        preconditions: multiField(block, 'Preconditions') || multiField(block, 'Common Precondition'),
        steps: multiField(block, 'Test Steps'),
        expected: multiField(block, 'Expected Result'),
        group: currentGroup,
        wikiLink: currentWikiLink,
      });
      i = j;
      continue;
    }
    const headingMatch = line.match(/^(#{1,3})\s+(.+)/);
    if (headingMatch) { currentGroup = headingMatch[2].trim(); currentWikiLink = null; }
    const wikiMatch = line.match(/Wiki source:\*\*\s*\[(.+?)\]\((https?:\/\/[^\s)]+)\)/);
    if (wikiMatch) currentWikiLink = { title: wikiMatch[1], url: wikiMatch[2] };
    i++;
  }
  return tcs;
}

function verifyMultilineSource(tcs) {
  const problems = [];
  const checks = [{ key: 'preconditions', col: 'G (Test Condition)' }, { key: 'steps', col: 'H (Test Step)' }];
  for (const tc of tcs) {
    for (const c of checks) {
      const text = tc[c.key] || '';
      const markers = (text.match(/\d+\.\s/g) || []).length;
      if (markers >= 2 && !text.includes('\n')) problems.push({ id: tc.id, col: c.col, preview: text.slice(0, 80) });
    }
  }
  return problems;
}

function colLetter(idx) { let s = ''; let n = idx + 1; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; }

/**
 * @param {object} config
 * @param {string} config.mdPath - absolute path to 03-test-cases.md
 * @param {string} config.spreadsheetId
 * @param {string} config.tabName - existing tab to overwrite (must already exist)
 * @param {number} [config.expectedTcCount] - hard gate; omit to skip the count check
 * @param {string} config.sheetTitle - text for the merged title row
 * @param {string} [config.legendText] - text for the merged legend row (sane default provided)
 * @param {string} [config.credentialsDir] - defaults to <repo-root>/playwright/credentials
 * @param {object} [config.priorityOrder] - override DEFAULT_PRIORITY_ORDER
 * @param {object} [config.typeMap] - override DEFAULT_TYPE_MAP
 * @param {number[]} [config.columnWidths] - override DEFAULT_COLUMN_WIDTHS (must be length 17)
 */
async function syncTestCasesToSheet(config) {
  const {
    mdPath, spreadsheetId, tabName, expectedTcCount, sheetTitle,
    legendText = 'Legend: High=1/Medium=2/Low=5 (Execution Order) · Status default = Not Start · Remark = [จุดประสงค์]/[อ้างอิง QA] · แถวพื้น cyan = group header (📄 = wiki source link ต่อจอ/ส่วนนั้น)',
    credentialsDir = DEFAULT_CRED_DIR,
    priorityOrder = DEFAULT_PRIORITY_ORDER,
    typeMap = DEFAULT_TYPE_MAP,
    columnWidths = DEFAULT_COLUMN_WIDTHS,
  } = config;

  if (!mdPath || !spreadsheetId || !tabName || !sheetTitle) {
    throw new Error('syncTestCasesToSheet requires: mdPath, spreadsheetId, tabName, sheetTitle');
  }

  function priorityRank(p) { const k = Object.keys(priorityOrder).find(k => p.startsWith(k)); return k ? priorityOrder[k] : 3; }
  function priorityLabel(p) { if (p.startsWith('Critical')) return 'High'; const k = Object.keys(priorityOrder).find(k => p.startsWith(k)); return k || 'Medium'; }
  function typeLabel(t) { return typeMap[t] || t; }

  const tcs = parseMarkdown(mdPath);
  console.log(`Parsed ${tcs.length} TC blocks from ${mdPath}`);
  if (typeof expectedTcCount === 'number' && tcs.length !== expectedTcCount) {
    throw new Error(`FATAL: expected ${expectedTcCount} TC, parsed ${tcs.length}. Aborting — no write performed.`);
  }

  const mlProblems = verifyMultilineSource(tcs);
  if (mlProblems.length > 0) {
    const lines = mlProblems.slice(0, 20).map(p => `  - ${p.id} [${p.col}]: ${p.preview}...`).join('\n');
    throw new Error(`FATAL: ${mlProblems.length} TC(s) have >=2 numbered items but no real newline in source md — fix the .md first, not this script:\n${lines}`);
  }
  console.log('Multi-line source check: PASS (0 TC with un-broken numbered lists in Preconditions/Test Steps).');

  const wikiLinkedGroups = new Set(tcs.filter(t => t.wikiLink).map(t => t.group)).size;
  const totalGroups = new Set(tcs.map(t => t.group)).size;
  console.log(`Wiki-source links found for ${wikiLinkedGroups}/${totalGroups} distinct groups.`);

  const auth = getAuth(credentialsDir);
  const sheets = google.sheets({ version: 'v4', auth });
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const tabInfo = meta.data.sheets.find(s => s.properties.title === tabName);
  if (!tabInfo) throw new Error(`Tab "${tabName}" not found in spreadsheet ${spreadsheetId}.`);
  const sheetId = tabInfo.properties.sheetId;

  const rows = [[sheetTitle], [legendText], DEFAULT_HEADER];
  const rowMeta = ['title', 'legend', 'header'];
  const groupLinkInfo = [];
  let lastGroup = null;
  for (const tc of tcs) {
    if (tc.group && tc.group !== lastGroup) {
      const groupRow = new Array(17).fill('');
      if (tc.wikiLink) {
        const linkLine = `📄 ${tc.wikiLink.title}`;
        groupRow[1] = `${tc.group}\n${linkLine}`;
        groupLinkInfo.push({ rowIdx: rows.length, headingLen: tc.group.length + 1, url: tc.wikiLink.url });
      } else {
        groupRow[1] = tc.group;
      }
      rows.push(groupRow);
      rowMeta.push('group');
      lastGroup = tc.group;
    }
    const remark = `[จุดประสงค์] ${tc.title}\n[อ้างอิง QA] ${tc.reqId} · ${tc.e2eRef} · atom ${tc.atomRef || 'N/A'}`;
    rows.push([
      String(priorityRank(tc.priority)), tc.id, '', tc.e2eRef, typeLabel(tc.type),
      tc.title, tc.preconditions, tc.steps, tc.expected, '',
      '1', priorityLabel(tc.priority), 'Not Start', '', '', '', remark,
    ]);
    rowMeta.push('tc');
  }
  const groupRowIndexes = []; rowMeta.forEach((m, idx) => { if (m === 'group') groupRowIndexes.push(idx); });
  const tcRowIndexes = []; rowMeta.forEach((m, idx) => { if (m === 'tc') tcRowIndexes.push(idx); });
  console.log(`Total rows to write: ${rows.length} (${tcs.length} TC + ${groupRowIndexes.length} group headers + 3 header rows)`);
  console.log(`Group headers carrying a clickable wiki-source link: ${groupLinkInfo.length}`);

  const lastCol = colLetter(16);
  await sheets.spreadsheets.values.clear({ spreadsheetId, range: `'${tabName}'!A1:${lastCol}5000` });
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    resource: { requests: [{
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 5000, startColumnIndex: 0, endColumnIndex: 17 },
        cell: { userEnteredFormat: { backgroundColor: { red: 1, green: 1, blue: 1 }, textFormat: { bold: false }, wrapStrategy: 'OVERFLOW_CELL' } },
        fields: 'userEnteredFormat(backgroundColor,textFormat.bold,wrapStrategy)',
      },
    }] },
  });

  await sheets.spreadsheets.values.update({ spreadsheetId, range: `'${tabName}'!A1`, valueInputOption: 'RAW', resource: { values: rows } });

  const requests = [];
  requests.push({ repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: rows.length, startColumnIndex: 5, endColumnIndex: 9 }, cell: { userEnteredFormat: { wrapStrategy: 'WRAP', verticalAlignment: 'TOP' } }, fields: 'userEnteredFormat(wrapStrategy,verticalAlignment)' } });
  requests.push({ repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: rows.length, startColumnIndex: 16, endColumnIndex: 17 }, cell: { userEnteredFormat: { wrapStrategy: 'WRAP', verticalAlignment: 'TOP' } }, fields: 'userEnteredFormat(wrapStrategy,verticalAlignment)' } });
  requests.push({ repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 17 }, cell: { userEnteredFormat: { backgroundColor: { red: 34/255, green: 42/255, blue: 53/255 }, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } } } }, fields: 'userEnteredFormat(backgroundColor,textFormat)' } });
  requests.push({ mergeCells: { range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 17 }, mergeType: 'MERGE_ALL' } });
  requests.push({ repeatCell: { range: { sheetId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 17 }, cell: { userEnteredFormat: { backgroundColor: { red: 255/255, green: 249/255, blue: 224/255 } } }, fields: 'userEnteredFormat(backgroundColor)' } });
  requests.push({ mergeCells: { range: { sheetId, startRowIndex: 1, endRowIndex: 2, startColumnIndex: 0, endColumnIndex: 17 }, mergeType: 'MERGE_ALL' } });
  requests.push({ repeatCell: { range: { sheetId, startRowIndex: 2, endRowIndex: 3, startColumnIndex: 0, endColumnIndex: 17 }, cell: { userEnteredFormat: { backgroundColor: { red: 220/255, green: 230/255, blue: 242/255 }, textFormat: { bold: true } } }, fields: 'userEnteredFormat(backgroundColor,textFormat)' } });
  requests.push({ updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 3 } }, fields: 'gridProperties.frozenRowCount' } });

  requests.push({ repeatCell: { range: { sheetId, startRowIndex: 3, endRowIndex: rows.length, startColumnIndex: 0, endColumnIndex: 1 }, cell: { userEnteredFormat: { backgroundColor: { red: 243/255, green: 243/255, blue: 243/255 } } }, fields: 'userEnteredFormat(backgroundColor)' } });
  requests.push({ repeatCell: { range: { sheetId, startRowIndex: 3, endRowIndex: rows.length, startColumnIndex: 10, endColumnIndex: 12 }, cell: { userEnteredFormat: { backgroundColor: { red: 243/255, green: 243/255, blue: 243/255 } } }, fields: 'userEnteredFormat(backgroundColor)' } });
  requests.push({ repeatCell: { range: { sheetId, startRowIndex: 3, endRowIndex: rows.length, startColumnIndex: 12, endColumnIndex: 13 }, cell: { userEnteredFormat: { backgroundColor: { red: 242/255, green: 242/255, blue: 242/255 } } }, fields: 'userEnteredFormat(backgroundColor)' } });
  for (const idx of groupRowIndexes) requests.push({ repeatCell: { range: { sheetId, startRowIndex: idx, endRowIndex: idx + 1, startColumnIndex: 0, endColumnIndex: 17 }, cell: { userEnteredFormat: { backgroundColor: { red: 0, green: 1, blue: 1 }, textFormat: { bold: true }, wrapStrategy: 'OVERFLOW_CELL' } }, fields: 'userEnteredFormat(backgroundColor,textFormat,wrapStrategy)' } });

  columnWidths.forEach((w, colIdx) => requests.push({ updateDimensionProperties: { range: { sheetId, dimension: 'COLUMNS', startIndex: colIdx, endIndex: colIdx + 1 }, properties: { pixelSize: w }, fields: 'pixelSize' } }));

  requests.push({ updateDimensionProperties: { range: { sheetId, dimension: 'ROWS', startIndex: 0, endIndex: 1 }, properties: { pixelSize: 40 }, fields: 'pixelSize' } });
  requests.push({ updateDimensionProperties: { range: { sheetId, dimension: 'ROWS', startIndex: 1, endIndex: 2 }, properties: { pixelSize: 40 }, fields: 'pixelSize' } });
  requests.push({ updateDimensionProperties: { range: { sheetId, dimension: 'ROWS', startIndex: 2, endIndex: 3 }, properties: { pixelSize: 24 }, fields: 'pixelSize' } });
  const linkedRowIdxSet = new Set(groupLinkInfo.map(g => g.rowIdx));
  for (const idx of groupRowIndexes) requests.push({ updateDimensionProperties: { range: { sheetId, dimension: 'ROWS', startIndex: idx, endIndex: idx + 1 }, properties: { pixelSize: linkedRowIdxSet.has(idx) ? 40 : 24 }, fields: 'pixelSize' } });

  const charsPerLine = { F: 40, G: 34, H: 50, I: 50, Q: 46 };
  const SAFETY_FACTOR = 1.25;
  function estLines(text, cpl) { if (!text) return 1; let total = 0; for (const l of text.split('\n')) total += Math.max(1, Math.ceil((l.length * SAFETY_FACTOR) / cpl)); return total; }
  const rowHeights = {};
  for (const idx of tcRowIndexes) {
    const rv = rows[idx];
    const maxLines = Math.max(estLines(rv[5], charsPerLine.F), estLines(rv[6], charsPerLine.G), estLines(rv[7], charsPerLine.H), estLines(rv[8], charsPerLine.I), estLines(rv[16], charsPerLine.Q));
    const px = Math.max(21, maxLines * 15 + 10);
    rowHeights[idx] = px;
    requests.push({ updateDimensionProperties: { range: { sheetId, dimension: 'ROWS', startIndex: idx, endIndex: idx + 1 }, properties: { pixelSize: px }, fields: 'pixelSize' } });
  }

  const CHUNK = 400;
  for (let k = 0; k < requests.length; k += CHUNK) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId, resource: { requests: requests.slice(k, k + CHUNK) } });
    console.log(`Applied format batch ${k}-${k + Math.min(CHUNK, requests.length - k)}`);
  }

  const linkRequests = groupLinkInfo.map(g => ({
    updateCells: {
      range: { sheetId, startRowIndex: g.rowIdx, endRowIndex: g.rowIdx + 1, startColumnIndex: 1, endColumnIndex: 2 },
      rows: [{ values: [{
        userEnteredValue: { stringValue: rows[g.rowIdx][1] },
        textFormatRuns: [
          { startIndex: 0, format: { bold: true } },
          { startIndex: g.headingLen, format: { bold: true, link: { uri: g.url }, foregroundColor: { red: 0.06, green: 0.35, blue: 0.8 }, underline: true } },
        ],
      }] }],
      fields: 'userEnteredValue,textFormatRuns',
    },
  }));
  for (let k = 0; k < linkRequests.length; k += CHUNK) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId, resource: { requests: linkRequests.slice(k, k + CHUNK) } });
  }
  console.log(`Applied ${linkRequests.length} wiki-source hyperlinks to group-header rows.`);

  // ---- POST-WRITE VERIFICATION (mandatory — always runs, never skippable) ----
  console.log('\n--- POST-WRITE VERIFICATION ---');
  const readBack = await sheets.spreadsheets.values.get({ spreadsheetId, range: `'${tabName}'!A1:${lastCol}${rows.length}` });
  const rbRows = readBack.data.values;
  let mismatchCount = 0;
  for (const idx of tcRowIndexes) {
    const h = (rbRows[idx] && rbRows[idx][7]) || '';
    const markers = (h.match(/\d+\.\s/g) || []).length;
    if (markers >= 2 && !h.includes('\n')) { mismatchCount++; console.error(`  MISMATCH: row ${idx + 1} (${rbRows[idx][1]}) col H missing real newline after write`); }
  }
  console.log(`Newline verification: ${mismatchCount === 0 ? 'PASS' : 'FAIL'} (${tcRowIndexes.length} TC rows checked, ${mismatchCount} mismatch)`);

  const gridMeta = await sheets.spreadsheets.get({ spreadsheetId, ranges: [`'${tabName}'!A1:A${rows.length}`], fields: 'sheets(data(rowMetadata(pixelSize)))' });
  const liveRowMeta = gridMeta.data.sheets[0].data[0].rowMetadata;
  let heightMismatch = 0;
  for (const idx of tcRowIndexes) { if (!liveRowMeta[idx] || liveRowMeta[idx].pixelSize !== rowHeights[idx]) heightMismatch++; }
  console.log(`Row-height apply verification: ${heightMismatch === 0 ? 'PASS' : `FAIL (${heightMismatch} rows did not persist the requested pixelSize)`}`);
  console.log('NOTE: this confirms requested row heights were APPLIED — the Sheets API has no endpoint to confirm true wrapped-text visual fit. A 1.25x safety margin is used for this reason; do one manual visual spot-check before handing to a manual tester.');

  let linkVerified = 0;
  if (groupLinkInfo.length > 0) {
    const hyperlinkCheck = await sheets.spreadsheets.get({ spreadsheetId, ranges: groupLinkInfo.map(g => `'${tabName}'!B${g.rowIdx + 1}`), fields: 'sheets(data(rowData(values(textFormatRuns))))' });
    hyperlinkCheck.data.sheets.forEach(s => s.data.forEach(d => (d.rowData || []).forEach(rd => (rd.values || []).forEach(v => {
      if (v.textFormatRuns && v.textFormatRuns.some(r => r.format && r.format.link)) linkVerified++;
    }))));
  }
  console.log(`Hyperlink verification: ${linkVerified}/${groupLinkInfo.length} group cells confirmed to carry a live link.`);

  console.log(`\nDONE. Wrote ${rows.length} rows (${tcs.length} TC + ${groupRowIndexes.length} group headers) to "${tabName}".`);

  return {
    tcCount: tcs.length,
    rowsWritten: rows.length,
    groupHeaders: groupRowIndexes.length,
    hyperlinksApplied: linkRequests.length,
    verification: { newlineMismatch: mismatchCount, heightMismatch, hyperlinkVerified: linkVerified },
  };
}

module.exports = { syncTestCasesToSheet, parseMarkdown, verifyMultilineSource };
