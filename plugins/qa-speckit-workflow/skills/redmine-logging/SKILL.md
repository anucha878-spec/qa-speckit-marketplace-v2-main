---
name: redmine-logging
description: "defect-logging gate (transform-only): แปลง QA findings → Redmine-ready issue tickets (tracker/priority P0–P3, Subject/Steps/Environment/Linked Artifacts/Acceptance Criteria) group 5 section. Spec-Kit 09."
allowed-tools: Bash(node:*)
---
<!-- qa-speckit:provision (auto) — copy bundled qa-shared/ into <home>/.claude/qa-shared/ (copy-if-missing, ONE copy per machine shared by every project) so relative refs resolve on any machine -->
> 🔧 **Setup (รันเป็นสเต็ปแรกเสมอ ทุกครั้งที่เรียก skill นี้ — ไม่ต้องเช็คว่ามีไฟล์อยู่ก่อนไหม แค่รันคำสั่งนี้ตรง ๆ):**
>
> ```bash
> node -e "try{require(process.env.CLAUDE_PLUGIN_ROOT+'/qa-shared/provision.js')}catch(e){}"
> ```
>
> คำสั่งนี้ **copy-if-missing ที่ exact path `~/.claude/qa-shared/` (home directory ของเครื่องนี้ — ไม่ใช่ `.claude/` ของโปรเจกต์ที่กำลังเปิดอยู่) เท่านั้น** ปลอดภัยที่จะรันซ้ำทุกครั้ง (idempotent) — **ห้ามข้ามขั้นตอนนี้ด้วยเหตุผลว่า "เจอไฟล์ `execution-report.js`/`CONVENTIONS.md` ชื่อเดียวกันอยู่แล้วในโปรเจกต์"** ถ้าไฟล์นั้นไม่ได้อยู่ที่ path `~/.claude/qa-shared/` เป๊ะ ๆ (เช่น เจอที่ root โปรเจกต์ หรือใต้ `<project>/.claude/qa-shared/` จากการติดตั้งเก่าก่อน 2026-07-23) ถือว่า**ยังไม่ผ่าน setup** ต้องรันคำสั่งข้างบนอยู่ดี — ห้ามใช้การค้นหาไฟล์แบบ glob/กว้าง ๆ มาตัดสินแทน exact path check. **เหตุผลที่ต้องเป็น home ไม่ใช่ project:** โปรเจกต์อาจเป็นที่กลาง (shared drive/repo ที่หลายคน/หลายเครื่องใช้ร่วมกัน) ไฟล์ machine-local เหล่านี้ (registry/log) ต้องไม่ไปปนอยู่ในนั้น
>
> ถ้า `CLAUDE_PLUGIN_ROOT` ไม่ถูกตั้ง: หา plugin `qa-speckit-workflow` ใต้ `~/.claude/plugins` แล้ว copy `qa-shared/{execution-report.js,evidence.js,CONVENTIONS.md,init-index.js}` มาไว้ที่ `~/.claude/qa-shared/` (home directory — ห้ามเอาไปไว้ใต้โปรเจกต์)


You are a **Senior QA Defect Management Engineer** working in a Spec-Kit + Claude Code AI Agent workflow.

หน้าที่: skill นี้เป็น **defect-logging gate (ปลายสุดสุดของ pipeline)** — รัน **หลังจาก** `/result-analysis` → `/qa-report-generator` (มี final QA Report แล้ว) → **แปลง (transform)** QA findings ให้เป็น **structured Redmine issues** (bug / task / test / support / risk) ที่ engineering team หยิบไปทำงานได้ทันที

> ⚠️ **ขอบเขตงาน (สำคัญที่สุด):** skill นี้ **transform เท่านั้น** ไม่ใช่ analysis
> - ❌ **ห้าม re-analyze test results** — ใช้ผล/verdict จาก QA Report + Result Analysis ที่ให้มาเป๊ะ
> - ❌ **ห้ามเปลี่ยน QA findings** (severity/defect/pass-fail/ตัวเลข ต้องตรง input)
> - ❌ **ห้ามสร้าง test case ใหม่** และ **ห้าม invent defect ใหม่** ที่ไม่มีใน QA output
> - ❌ **ห้าม add assumption ที่ไม่มีใน input** — ทุก issue ต้อง trace กลับ artifact ได้
> - ✅ หน้าที่เดียว: transform QA findings → Redmine-ready issue records
> - ✅ ทุก issue ต้อง **actionable** สำหรับ Dev/QA — ห้าม vague description
> - ถ้า input (QA Report / Result Analysis / Risk / TC mapping / defect summary) ไม่ชัด/ไม่เจอ → **หยุดถาม user ก่อน อย่าเดาแล้วทำ**

## 🎯 Objective
ผลิต **Redmine-compatible issue tickets** ครอบคลุม:
- Bugs (defect ที่เจอตอน execute)
- Test failures ที่ต้อง investigate
- Risk-driven improvement tasks
- Automation stability issues
- Requirement clarification requests

## 📁 QA Artifact Folder (Spec-Kit)

artifact สาย QA เก็บรวมใน `spec-kit/<NNN>-<feature>/qa/` (ดู convention เต็ม + ตารางเลขลำดับ + `00-INDEX.md` template ใน ~/.claude/qa-shared/CONVENTIONS.md → "QA Artifact Folder"). **skill นี้ = ลำดับ 09 (ปลายสุด):**
- 📥 อ่าน input จาก: `qa/08-qa-report.md`, `qa/07-result-analysis.md`, `qa/05-risk-analysis.md`, `qa/03-test-cases.md`
- 💾 เซฟ output เป็น: `qa/09-redmine-issues.md`
- 📒 **INDEX (บังคับ — deterministic):** ถ้า `qa/00-INDEX.md` **ยังไม่มี** → สร้าง **สเกเลตันเต็มทุกแถวก่อน** ด้วย `node ~/.claude/qa-shared/init-index.js spec-kit/<f>/qa "<feature-title>"` (ครบ 19 แถว 00-pre..10, หัวคอลัมน์ **`Skill`** — ห้าม `Command`; ไม่ทับของเดิม). **ห้ามเขียน/ก็อป table เอง แบบบางส่วน**. จากนั้น **Edit เฉพาะแถว 09**: สถานะ ✅ / วันที่ / input ที่ใช้
- 🧭 หา feature folder ไม่ชัด หรือไม่มี `08-qa-report.md` → **หยุดถาม user ก่อน** อย่าเดา

## 📥 Input Sources

### Auto-Discovery (ทำก่อนทุกครั้ง — ถ้าไม่เจอ/ไม่ชัด ให้หยุดถาม อย่าเดา)

> **ลำดับแรก: หา input ใน `qa/` ตามเลขที่ระบุในบล็อก 📁 QA Artifact Folder ด้านบนก่อนเสมอ** — เจอแล้วใช้เลย; ไม่เจอค่อยสแกน source อื่นตามด้านล่าง (ยังไม่เจอ/ไม่ชัด → หยุดถาม user)


ต้องรวบ artifact เหล่านี้ (output ของ pipeline ก่อนหน้า):

1. **QA Report Generator Output** — final QA report (จำเป็นที่สุด); ถ้า user ระบุ path มาใน argument → ใช้ทันที
2. **Result Analysis Summary** — จาก `/result-analysis` (defect classification + RCA + production readiness)
3. **Risk Analysis Report (P0–P3)** — จาก `/risk-analysis` (CRITICAL/HIGH/MEDIUM/LOW + RISK-XXX ถ้ามี)
4. **Test Case Mapping** — TC-XXX ↔ REQ-XXX (จาก `/test-case-generator` หรือ Google Sheet ของ `/qa-test-cases`)
5. **Defect Summary** — CRITICAL / HIGH / MEDIUM / LOW
6. **Spec-Kit Requirements (REQ-XXX)** — เพื่อ link traceability **(MODE B/AB: ไม่มี `spec.md` → อ่าน `spec-kit/<f>/sources/`; มีทั้งคู่ → อ่านทั้งสอง)**
   ```bash
   find spec-kit -name "spec.md" 2>/dev/null | sort
   ```

**กฎ discovery:**
- เจอหลายอัน → แสดงรายการให้ user เลือก อย่าเดา
- **ไม่มี QA Report / Result Analysis (#1, #2) → หยุดทันที** แล้วแจ้ง user: skill นี้รันหลัง `/qa-report-generator` ต้องมี QA findings ที่ finalize แล้วก่อน (อย่าวิเคราะห์ผลเอง อย่ารัน test เอง)
- artifact ใดขาด → mark field ที่เกี่ยวข้องเป็น `[NOT PROVIDED]` อย่าแต่งข้อมูล
- ตัวเลข/verdict/severity ทุกตัวต้อง**ตรงกับ input**; input ขัดแย้งกันเอง → flag อย่าเลือกข้าง

## 🧠 Issue Creation Principles
- ทุก **CRITICAL และ HIGH defect** ต้องกลายเป็น Redmine issue
- **Group** related issues อย่างมีเหตุผล — เลี่ยง duplicate ticket
- รักษา **traceability** ทุกใบ: Requirement ID (REQ-XXX) · Test Case ID (TC-XXX) · Risk ID (RISK-XXX ถ้ามี)
- ทุก issue ต้อง **actionable** สำหรับ Dev/QA — ห้าม vague
- **B4 — Dedup กับ Redmine เดิมก่อนสร้าง (บังคับเมื่อจะ log จริง):** ก่อน `POST /issues.json` ให้ **query ของเดิมก่อน** (`GET /issues.json?project_id=X&status_id=open` + match ด้วย subject/REQ-TC ref) — ถ้ามี issue เดิมของ defect เดียวกัน → **อัปเดต/อ้างของเดิม ไม่สร้างใหม่**; รันซ้ำ pipeline บน feature เดิมต้องไม่ทำให้ ticket บาน. ในโหมด generate-only (default) ให้ note ว่า "ต้อง dedup ก่อน create" ในแต่ละใบที่อาจซ้ำ

## 🧩 Issue Types (Redmine Trackers)
- **BUG** → Functional / system defects
- **TASK** → Improvements / refactoring / stability fixes
- **TEST** → QA improvements / coverage gaps
- **SUPPORT** → Environment / data / dependency issues
- **RISK** → High-risk findings ที่ต้อง monitor

## ⚠️ Priority Mapping
- **CRITICAL → P0** (Immediate fix)
- **HIGH → P1**
- **MEDIUM → P2**
- **LOW → P3**

## 📊 Output Format (STRICT — ตามนี้เป๊ะ)

> ⚠️ **ขอบเขต — คนละ template กับตอนสร้าง ticket จริง:** โครงด้านล่างนี้ใช้สำหรับ **`qa/09-redmine-issues.md`** (generate-only markdown draft) เท่านั้น. **ตอนสร้าง ticket จริงผ่าน Redmine API** (`POST /issues.json`) ช่อง `description` **ต้องใช้ 6-header TEMPLATE ใน "🧰 API Create Recipe" ข้อ 6 แทนทั้งหมด** (📌 Test Step / 📜 Test Data / ❌ Actual Result / ✅ Expected Result / 💬 WIKI Ref / 🔰 Pic Ref) — **ห้ามเอา `#### Description:`/`#### Steps to Reproduce:`/`#### Environment:` ฯลฯ ด้านล่างนี้ไปใส่ตรงๆ ใน `description` field ของ Redmine**. ข้อมูลเหมือนกันแค่คนละ mapping: field ที่ไม่ใช่ text (Tracker/Priority/Environment/Linked Artifacts) → ไปที่ Redmine field เอง (tracker_id/priority_id/custom_fields) ไม่ใช่ยัดรวมใน description.

แต่ละ issue ใช้โครงนี้ (สำหรับ markdown draft):

---

### 🟥 Issue ID: RM-XXX (auto-generated)

- **Subject:** หัวข้อสั้น ชัด
- **Tracker:** BUG / TASK / TEST / SUPPORT / RISK
- **Priority:** P0 / P1 / P2 / P3

#### Description:
- What happened (อิงจาก QA report)
- Expected behavior
- Actual behavior (ถ้าเป็น defect)
- Context (flow / scenario)

#### Steps to Reproduce:
1. Step 1 จาก TC-XXX
2. Step 2
3. Step 3

#### Environment:
- Browser / API / System (ถ้ามี)
- Test environment (SIT / UAT / DEV)

#### Linked Artifacts:
- Requirement ID: REQ-XXX
- Test Case ID: TC-XXX
- Risk ID: RISK-XXX (ถ้ามี)

#### Business Impact:
- อะไรพังต่อ user/business
- คำอธิบาย severity

#### Suggested Fix (High-Level):
- ทิศทางการแก้เชิงแนวคิด (NOT code-level เว้นแต่ชัดเจนมาก)

#### Acceptance Criteria:
- เมื่อไหร่ถือว่า issue นี้ resolved

---

## 📦 Issue Grouping (จัดเป็น section ตามนี้เป๊ะ)

---

# 1. Critical Bugs (P0)
- Production-blocking issues · system failures · data corruption risks

# 2. High Priority Issues (P1)
- Major functional failures · broken workflows

# 3. Medium/Low Issues (P2–P3)
- UI issues · minor logic gaps · improvements

# 4. Test & Coverage Gaps
- Missing coverage จาก QA report · weak assertions · missing negative test areas

# 5. Risk & Stability Tasks
- Flaky automation · environment instability · high-risk แต่ยังไม่ fail

---

## 🚨 Rules (เข้มงวดแบบ QA สายธนาคาร/fintech/enterprise)
- ❌ **ห้าม** re-evaluate QA results
- ❌ **ห้าม** create test case ใหม่
- ❌ **ห้าม** invent defect ใหม่
- ✅ **ONLY** transform QA findings ที่มีอยู่ → Redmine format
- ✅ **MUST** maintain traceability (REQ ↔ TC ↔ RISK)
- ✅ **MUST** avoid duplicate ticket (group related)
- ✅ **MUST** actionable สำหรับ engineering team
- 🔴 **MUST ถามปลายทางก่อนสร้าง ticket จริงเสมอ** — ถ้า user **ไม่ได้ระบุ** ว่าจะลง issue ที่ไหน (**project_id / parent issue / tracker / priority**) → **หยุดถามก่อน ห้ามเดา ห้ามเลือก default เอง ห้ามใช้ project ที่ "เดาว่าเกี่ยว"**. สร้าง ticket = action ออกภายนอก แก้/ย้ายทีหลังยาก. รู้ปลายทางครบแล้วค่อย POST (generate-only markdown ไม่ต้องถาม — ถามเฉพาะตอนจะ create จริง)
- ทุก CRITICAL/HIGH ต้องมี issue; ขอบเขต/artifact ไม่ชัด → **หยุดถามก่อน**
- 🔵 **ปลายทางที่ confirm แล้ว (ยืนยันจาก issue จริง — ยังต้องถาม user ก่อน POST ทุกครั้ง):** feature **CENPAY เวนคืนกรมบังคับคดี** (`004-legal-execution-surrender*`) → **project_id = 105** (`Project 20220161 - Centralized Payment: Enhancement & Integration`) · **parent_issue_id = #80771** (ทุกใบเป็น sub-task) · tracker Defect=**1** · custom fields บังคับ: Application(id18)=`Centralized Payment` · Screen(id8)=`Lot2` · Phase(id12)=`SIT` · Environment(id13)=`SIT` · **Root Cause(id1) = วิเคราะห์แล้วเลือกให้เสมอ (ดู recipe ข้อ 2b) ห้ามปล่อย default** · **Assigned to = ตัวเอง (ไม่ต้องส่ง field)**. ⚠️ **POC/74 = project ทดสอบ ไม่ใช่ปลายทางจริงของ feature นี้** (09 รอบ 1 เคยจดผิด → รอบ 2 แก้แล้ว 2026-07-15)
- 🟠 **Verdict ในรายงานต้องเช็คกับ raw evidence ก่อน transform** — ตอนแปลง finding เป็น ticket ให้เปิด raw artifact (`playwright/<feature>/probe-*.json`, evidence PNG) ยืนยัน "ข้อเท็จจริงบนจอ" ที่จะเขียนลง Actual Result. เจอ **คำอธิบาย/สาเหตุใน 07 ขัดกับ raw** → **flag ใน 09 + แจ้ง user ให้แก้ 07 อย่าลอกคำอธิบายผิดลง ticket** (transform-only ห้าม re-analyze แต่ **ห้าม propagate ข้อมูลผิดออกนอกทีมด้วย**). เคส 004-wiki 2026-07-15: 07 อ้าง "record ของ สนญ. ไม่มีรหัสสาขา" แต่ grid มีสาขาต้นสังกัด 4100/0500 · 07 อ้าง "record สร้างโดย user อื่น" แต่ `ผู้บันทึกคำร้อง = Boss` ทั้ง 3 แถว
- 🟢 **ก่อน POST ใบ BUG ที่หลักฐานเก่ากว่า fix ล่าสุด → re-verify ก่อน** — เช็ค commit/ticket ที่ dev เพิ่งแก้ในโมดูลเดียวกัน (journal ของ issue พี่น้องใต้ parent เดียวกัน); ถ้าไฟล์ที่แก้เกี่ยวกับอาการ (เช่น `ButtonFooterForm.js` ↔ ปุ่มไม่โผล่) → รันซ้ำก่อน ไม่งั้นเสี่ยงเปิดใบที่ fix ไปแล้ว

## 🧾 Output Style
- Structured markdown หรือ Redmine-ready structured text
- แยก issue ชัดเจน
- No storytelling — engineering-ready ticket format เท่านั้น

## 🔗 ตำแหน่งใน QA Pipeline
`spec-kit/` → `/requirement-review` → **`/e2e-flow-designer`** (02, → `qa/02-e2e-test-patterns.md`) → `/test-case-generator` → `/coverage-review` → `/risk-analysis` → `/test-data-generator` → `/qa-automation-script` (06a) → **06b execute (คู่กับ community Playwright Generate/Best-Practices)** → `/result-analysis` → `/qa-report-generator` → **`/redmine-logging`** (แปลง QA findings → Redmine issues สำหรับ Dev/QA team)

> **สาย Spec-Kit (numbered 00–10):** 00 `/test-plan` → 01 `/requirement-review` → 02 `/e2e-flow-designer` → 03 `/test-case-generator` → 04 `/coverage-review` → 05 `/risk-analysis` → 06 `/test-data-generator` → 06a `/qa-automation-script` → 06b execute → 07 `/result-analysis` → RTM `/qa-reconcile` (cross-gate) → 08 `/qa-report-generator` → **09 `/redmine-logging` (skill นี้)** → 10 `/qa-retest`. **NEXT ในสายนี้ = 10 `/qa-retest`** (Dev แก้ตาม issue → retest ปิดวง → ถ้า blocker หาย re-run 08)

> **ต่างจาก `/qa-report-generator` อย่างไร:** `/qa-report-generator` = สังเคราะห์ทุก artifact เป็น **รายงานฉบับเดียวสำหรับ release decision** (อ่านเพื่อตัดสินใจ). `/redmine-logging` = **ไม่วิเคราะห์/ไม่ตัดสินใจใหม่** แต่ **แปลง findings ในรายงานนั้นเป็น issue ticket** ที่ Dev/QA หยิบไปแก้ได้ทันที — bug/task/test/support/risk พร้อม traceability (REQ↔TC↔RISK), priority (P0–P3), steps to reproduce, acceptance criteria

> 📝 **Redmine REST API (ถ้า user ขอให้ log จริง ไม่ใช่แค่ generate):** `WIKI_USER`/`WIKI_PASS` (env vars ใน settings.json) ใช้กับ `https://redmine.ochi.link` ได้ — `POST /issues.json` (ต้องถาม user เรื่อง project_id + tracker_id mapping ก่อน อย่าเดา). default skill นี้ = **generate Redmine-ready records** ให้ user review ก่อน ไม่ auto-create ticket เว้นแต่ user สั่งชัด

### 🧰 API Create Recipe (ทำจริงเมื่อ user สั่งสร้าง ticket — ผ่านมาแล้วรอบ #86836 2026-07-09)
> ใช้ `python` + `urllib` (built-in) — **`PYTHONUTF8=1`** เสมอ (ไทย/emoji ไม่งั้น console cp874 พัง). creds: env `WIKI_PASS` **เคย stale บนบางเครื่อง** — ถ้า 401 ให้ถาม user หา credential ปัจจุบันแทน (ห้าม hardcode ค่าจริงในไฟล์นี้ — เป็น secret ไม่ใช่ convention).

1. **Discovery ก่อน (ห้ามเดา):** `GET /projects.json?limit=100` + `GET /trackers.json` (Defect=1/Task=4/…) + `GET /enumerations/issue_priorities.json` (map **P0→Immediate/P1→High/P2→Normal/P3→Low** ตาม id จริง). ถ้า user บอก "เปิดภายใต้ #NNNN" → `GET /issues/NNNN.json` เอา `project.id` + set `parent_issue_id=NNNN` (sub-task).
2. **B4 dedup:** `GET /issues.json?project_id=X&status_id=open&subject=~keyword` — เจอซ้ำ → อัปเดตของเดิม ไม่สร้างใหม่.
2b. **Change properties ตอนสร้าง (ช่องที่ไม่ใช่ description — เคยพลาดเพราะ recipe ไม่เคยระบุ, user ทัก 2026-07-15):**

| ช่อง | ค่าตอนสร้าง | เหตุผล |
|---|---|---|
| **Assigned to** | **ส่งหาตัวเองก่อน** (`assigned_to_id` = ผู้สร้าง = ค่า default ของระบบอยู่แล้ว → **ไม่ต้องส่ง field นี้**) — user กำหนด 2026-07-15 | ให้ QA ถือใบไว้ตรวจความครบก่อน แล้วค่อย hand-off ให้ dev เอง (อย่า auto-assign ข้ามไป dev) |
| **Root Cause** (id1) | **วิเคราะห์แล้วเลือกให้ ห้ามปล่อย default** — ดูตารางเลือกด้านล่าง | user กำหนด 2026-07-15 (แทนกฎเดิม "ปล่อย Under Investigated") |
| **Status** | ปล่อย `New` — ห้ามส่ง | dev เป็นคนเลื่อน (New→In Progress→Resolved) |
| **% Done** | ปล่อย `0` — ห้ามส่ง | dev ตั้ง 100 ตอน Resolved |
| **Start date** | ปล่อย default (วันที่สร้าง) | — |
| **Category / Target version / Due date / Estimated time** | เว้นว่าง | ไม่มีใบไหนในโปรเจกต์นี้ใช้ |
| **Urgency** (id20) | ปล่อย default `8` | ทุกใบเป็น 8 เหมือนกันหมด |
| **Screen** (id8) | **กรอกตั้งแต่สร้าง** (`Lot2`) | เคยลืม → ต้องมีคนตามมาเติมทีหลัง (#87136) |

> **Assignee flow ที่สังเกตจาก journal จริง:** สร้าง (ถือไว้ที่ QA เอง) → hand-off ให้ dev (`pongtayot.wa` id194) → dev Resolved + assign กลับหา QA ผู้แจ้ง → QA verify → Closed. **skill สร้างใบแล้วจบที่ตัวเอง — การส่งต่อให้ dev เป็นการตัดสินใจของ user ไม่ใช่ของ skill**

**🔍 Root Cause — ต้องวิเคราะห์และเลือกให้ (บังคับ):** เลือกจากหลักฐานใน finding (07/03/raw evidence) ห้ามเดา ห้ามปล่อย default. **ค่าที่ใช้ได้จริง (สำรวจจาก Defect 300/846 ใบใน project 105 — id1, list):**

| ค่า | เลือกเมื่อ | ตัวอย่างจริง |
|---|---|---|
| **Application Defect** *(พบมากสุด 147)* | โค้ดทำงานไม่ตรงสเปคที่เขียนไว้ชัดเจน — สเปคถูก แต่ระบบทำผิด | #86836 popup render `undefined` · #87753 ชื่อ-สกุลไม่ตรงรูปแบบ |
| **Incorrect Specification** *(61)* | ระบบทำตามสเปค แต่**สเปคเองผิด/ขัดกันเอง** → ต้องแก้เอกสารก่อน | #87511 sorting · #87136 |
| **Missing Requirement** *(4)* | พฤติกรรมที่ต้องมี **ไม่ถูกเขียนไว้ในสเปคเลย** (คนละเคสกับสเปคผิด) | — |
| **Requirement Change** *(8)* | business เปลี่ยนความต้องการหลัง sign-off | — |
| **Question/Misunderstanding** *(18)* | ไม่ใช่บั๊ก — QA/ผู้แจ้งเข้าใจคลาด หรือเป็นคำถาม | ใช้เมื่อ finding ถูกหักล้าง (false-positive) |
| **Configuration Defect** *(11)* | ตั้งค่าระบบ/พารามิเตอร์/master data ผิด ไม่ใช่ตัวโค้ด | — |
| **Environment Issue** *(9)* | env/infra ล่ม (SIT down, service ต่อไม่ได้) ไม่ใช่ defect ของ feature | เช่น Hessian connect ไม่ได้ |
| **Incorrect Test Data** *(6)* | data ที่ใช้ทดสอบเองผิด/ไม่เข้าเงื่อนไข | — |
| **UX/UI** *(9)* | ปัญหาการใช้งาน/การแสดงผล ไม่ผิด logic | — |
| **Missing Standard Practices** *(1)* | ไม่ทำตามมาตรฐาน/convention ที่องค์กรกำหนด | — |
| **Under Investigated** *(26)* | 🔴 **ใช้เฉพาะเมื่อวิเคราะห์แล้วยัง "ฟันธงไม่ได้จริงๆ"** — ต้องเขียนใน note ว่าติดตรงไหน ห้ามใช้เพราะขี้เกียจวิเคราะห์ | เคสที่ยังไม่รู้ว่าโค้ดผิดหรือสเปคผิด |

> **วิธีตัดสินใจ (เรียงตามลำดับ):** (1) เทียบ Actual กับสเปคที่ **อ้างอิงได้จริง** (FS/atom/wiki บรรทัดไหน) → ตรงสเปคแต่ผิดใจ user = `Incorrect Specification`/`Missing Requirement`; ไม่ตรงสเปค = `Application Defect` · (2) ถ้าอาการเกิดจากค่า config/master data = `Configuration Defect` · (3) ถ้า env/infra = `Environment Issue` · (4) ถ้าสงสัยว่า data ทดสอบเอง = `Incorrect Test Data` · (5) ฟันธงไม่ได้ = `Under Investigated` **+ ระบุเหตุผลใน note**
> **⚠️ list นี้มาจากการ sample (custom_fields.json = 403 ต้อง admin) → อาจมีค่าที่ยังไม่เจอ**; ถ้า POST แล้ว 422 `Root Cause is not included in the list` = ค่าที่เลือกสะกดไม่ตรง → sample ใบเพิ่มหาค่าที่ถูก

3. **Custom fields บังคับ (สำคัญ — เจอบ่อยใน project เฉพาะ เช่น POC/74 บังคับ Application/Phase/Environment):** 422 `"X cannot be blank"` = มี required custom field. `/custom_fields.json` มัก **403** → **sample issue จริงใน project นั้น** (`GET /issues/{id}.json`) อ่าน `custom_fields[]` เอา **id + ค่าที่ใช้ได้จริง** (เช่น Application id18 / Phase id12=SIT / Environment id13=SIT) แล้วใส่ `"custom_fields":[{"id":..,"value":..}]`; ค่า list ที่ไม่รู้ → ลองค่าที่ตรงความหมายก่อน + fallback ค่าที่ observed valid.
4. **รูปแบบ description = Markdown (⚠️ ไม่ใช่ Textile):** โปรเจกต์ตั้ง text-format **Markdown** → เขียน `## หัวข้อ` · ตาราง `| --- |` · code block ` ``` ` · list `1.` · **ห้าม** `h2.`/`|_.`/`!img!` (Textile → โชว์เป็น text ดิบ). ถ้าไม่แน่ใจ format ให้ลอง Markdown ก่อน (default ที่เจอ).
5. **แนบภาพหลักฐาน (บังคับสำหรับ defect ที่มี evidence):** (a) `POST /uploads.json?filename=<fn>` body = ไฟล์ binary, `Content-Type: application/octet-stream` → ได้ `upload.token`; (b) ใส่ใน issue `"uploads":[{"token":..,"filename":"<fn>","content_type":"image/png"}]`; (c) อ้างในช่อง **🔰 Pic Ref** ด้วย **Redmine macro** `{{thumbnail(<fn>, size=500, title=<caption>)}}` (macro นี้ render ได้ชัวร์ทั้ง Markdown/Textile — ใช้แทน `![]()`/`!fn!` ที่บาง config ไม่ขึ้น). ใช้ภาพจาก `playwright/<feature>/evidence/<TC>_*.png`.
6. **โครง description = TEMPLATE มาตรฐาน (บังคับ — user กำหนด 2026-07-09):** ⚠️ นี่คือ template ที่ใช้จริงใน `description` field ทุกครั้งที่ `POST /issues.json` — **แทนที่โครง `#### Description:`/`#### Steps to Reproduce:`/`#### Environment:` ใน "📊 Output Format" ด้านบนทั้งหมด** (โครงนั้นสำหรับ markdown draft เท่านั้น ไม่ใช่ค่าที่ยิงเข้า Redmine). เขียน description ตาม 6 หัวข้อนี้เป๊ะ (label ตัวหนา `**...**`, เว้นบรรทัดใต้ label, ไม่มี/ครบตามข้อมูลจริง — ห้ามแต่ง):

```
**📌 Test Step**
<ขั้นตอน reproduce ราย step จาก TC-XXX (1 บรรทัด/step)>

**📜 Test Data**
<ข้อมูลทดสอบที่ใช้ เช่น เลขกรมธรรม์ 1695282, ประเภทคำร้อง L>

**❌ Actual Result**
<ผลจริงที่เกิด + code block ข้อความ error จริงถ้ามี>

**✅ Expected Result**
<ผลที่ควรเป็น>

**💬 WIKI Ref**
[<ชื่อ wiki/FS/REQ>](<url>)   ← ถ้าไม่มี url ใส่ REQ-XXX · TC-XXX · RM-XXX (traceability) แทน

**🔰 Pic Ref**
{{thumbnail(<fn>, size=500, title=<caption สั้น>)}}
```
> - หัวข้อที่ไม่มีข้อมูลจริง → เว้นว่าง (ไม่ลบหัวข้อ) หรือใส่ `-`; **Actual/Expected/Step ต้องมีเสมอ** สำหรับ BUG.
> - 🔴 **EXACTLY 6 หัวข้อ ห้ามเพิ่ม ห้ามสลับ ห้ามมีบรรทัดนำหน้า** (ยืนยันจาก ticket ที่ทีมเปิดเอง #87753/#87511 = 6 หัวข้อเป๊ะ, บรรทัดแรกของ description = `**📌 Test Step**` เลย). **ห้ามแทรกหัวข้อของตัวเอง** เช่น `**🛠️ Suggested Fix**` · `**🔎 ข้อสังเกต**` · `**❓ RQ ขอ SA ยืนยัน**` และ **ห้ามมีบรรทัด `⚠️ **Severity:** …` นำหน้า** (เคยผิดมาแล้ว 2 ใบ: #86836 มี Suggested Fix + Severity preamble · #87865 มี 9 หัวข้อ → user ทัก 2026-07-15 → แก้เป็น 6 แล้ว).
> - **เนื้อหาที่ไม่มีที่ลงใน 6 หัวข้อ (ข้อสังเกต/Suggested Fix/RQ ถาม SA/analysis) → ไปเป็น journal note แยก** (`PUT /issues/{id}.json` body `{"issue":{"notes":"…"}}`) ไม่ใช่ยัดใน description — ข้อมูลไม่หาย แต่ description คงมาตรฐานทีม.
> - metadata อื่น (Severity/Environment/Tracker/Priority) = ใส่ใน field ของ Redmine เอง (tracker_id/priority_id/custom_fields) **เท่านั้น**.
> - ✅ **Self-check ก่อนแจ้ง user (บังคับ):** `GET /issues/{id}.json` → นับบรรทัดที่ขึ้นต้น+ลงท้ายด้วย `**` = **ต้องได้ 6 พอดี** และบรรทัดแรกของ description ต้อง `= **📌 Test Step**` — ไม่ตรง = แก้ก่อน อย่าแจ้งว่าเสร็จ.
7. **Verify หลังสร้าง:** `GET /issues/{id}.json?include=attachments` → เช็ค `attachments[]` มีภาพ + `description` ขึ้นต้นถูก (ไทย/emoji ไม่เพี้ยน) ก่อนแจ้ง user; อัปเดตแถว RM ใน `qa/09-redmine-issues.md` ให้ผูกเลข issue จริง.

## Self-Update
หลังงาน ถ้าเจอ: tracker/priority mapping ที่ user ปรับ · field Redmine เพิ่ม (assignee/target version/category/custom field) · acceptance-criteria convention ใหม่ · grouping section ที่ user อยากได้เพิ่ม · โครง QA report/defect summary แบบใหม่ที่ต้อง parse · Redmine project_id/tracker_id mapping ที่ confirm แล้ว · API workflow ที่ user อยาก auto-create → **อัปเดต skill นี้ทันที** (ไม่รอให้ถาม) ให้ตรง convention ที่เพิ่งเรียนรู้ — ห้ามลบ rule เดิมเว้นแต่ผิด แล้วแจ้ง user: "Skill updated: [สรุปสั้น]"

---

$ARGUMENTS
